package content

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
)

var (
	idPattern       = regexp.MustCompile(`^[a-z0-9][a-z0-9-]*$`)
	exercisePattern = regexp.MustCompile(`^\d+-[a-z0-9-]+$`)
)

// LessonDir is the folder of one lesson under the content folder.
func LessonDir(contentDir, id string) string { return filepath.Join(contentDir, "lessons", id) }

// LoadTracks reads tracks.json.
func LoadTracks(contentDir string) ([]Track, error) {
	path := filepath.Join(contentDir, "tracks.json")
	var doc struct {
		Tracks []Track `json:"tracks"`
	}
	if err := decodeFile(path, &doc, false); err != nil {
		return nil, err
	}
	seen := map[string]bool{}
	for _, t := range doc.Tracks {
		for _, l := range t.Lessons {
			if !idPattern.MatchString(l.ID) || seen[l.ID] {
				return nil, errAt(path, 1, "bad or duplicate lesson id %q", l.ID)
			}
			seen[l.ID] = true
		}
	}
	return doc.Tracks, nil
}

// LoadPaths reads paths.json and checks its lesson ids against the syllabus.
// A missing file is an empty list.
func LoadPaths(contentDir string, tracks []Track) ([]Path, error) {
	path := filepath.Join(contentDir, "paths.json")
	if _, err := os.Stat(path); errors.Is(err, fs.ErrNotExist) {
		return []Path{}, nil
	}
	var doc struct {
		Paths []Path `json:"paths"`
	}
	if err := decodeFile(path, &doc, true); err != nil {
		return nil, err
	}
	known := map[string]bool{}
	for _, t := range tracks {
		for _, l := range t.Lessons {
			known[l.ID] = true
		}
	}
	var errs []error
	for _, p := range doc.Paths {
		seen := map[string]bool{}
		for _, step := range p.Steps {
			for _, id := range step.Lessons {
				switch {
				case !known[id]:
					errs = append(errs, errAt(path, 1, "path %q: unknown lesson id %q (not in tracks.json)", p.ID, id))
				case seen[id]:
					errs = append(errs, errAt(path, 1, "path %q: lesson %q is repeated", p.ID, id))
				}
				seen[id] = true
			}
		}
	}
	if len(errs) > 0 {
		return nil, errors.Join(errs...)
	}
	if doc.Paths == nil {
		return []Path{}, nil
	}
	return doc.Paths, nil
}

// LoadLesson reads one lesson folder. It reports the first problem of every
// broken file, joined into one error.
func LoadLesson(contentDir, id string) (*Lesson, error) {
	if !idPattern.MatchString(id) {
		return nil, errAt(contentDir, 1, "bad lesson id %q", id)
	}
	dir := LessonDir(contentDir, id)
	l := &Lesson{ID: id}
	var errs []error
	add := func(err error) {
		if err != nil {
			errs = append(errs, err)
		}
	}
	add(loadMeta(filepath.Join(dir, "meta.json"), &l.Meta))

	mdPath := filepath.Join(dir, "lesson.md")
	src, err := readText(mdPath)
	add(err)
	if err == nil {
		l.Stages, err = ParseLesson(mdPath, src)
		add(err)
	}
	l.Quiz, err = loadQuiz(filepath.Join(dir, "quiz.json"))
	add(err)
	l.Cards, err = loadCards(filepath.Join(dir, "cards.json"))
	add(err)

	entries, err := os.ReadDir(filepath.Join(dir, "exercises"))
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		add(err)
	}
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		ex, err := loadExercise(filepath.Join(dir, "exercises", e.Name()), e.Name())
		add(err)
		if err == nil {
			l.Exercises = append(l.Exercises, *ex)
		}
	}
	slices.SortFunc(l.Exercises, func(a, b Exercise) int { return exerciseOrder(a.ID, b.ID) })
	if len(errs) > 0 {
		return nil, errors.Join(errs...)
	}
	return l, nil
}

// exerciseOrder sorts "2-x" before "10-y".
func exerciseOrder(a, b string) int {
	na, _, _ := strings.Cut(a, "-")
	nb, _, _ := strings.Cut(b, "-")
	if len(na) != len(nb) {
		return len(na) - len(nb)
	}
	return strings.Compare(a, b)
}

func readText(path string) (string, error) {
	data, err := os.ReadFile(path)
	if errors.Is(err, fs.ErrNotExist) {
		return "", errAt(path, 1, "file is missing")
	}
	if err != nil {
		return "", errAt(path, 1, "cannot read: %v", err)
	}
	text := strings.TrimPrefix(string(data), "\ufeff")
	return strings.ReplaceAll(text, "\r\n", "\n"), nil
}

func lineAt(data []byte, offset int64) int {
	offset = min(max(offset, 0), int64(len(data)))
	return 1 + bytes.Count(data[:offset], []byte("\n"))
}

func jsonError(path string, data []byte, offset int64, err error) error {
	var syntax *json.SyntaxError
	var typ *json.UnmarshalTypeError
	switch {
	case errors.As(err, &syntax):
		offset = syntax.Offset
	case errors.As(err, &typ):
		offset = typ.Offset
	}
	return errAt(path, lineAt(data, offset), "invalid JSON: %v", err)
}

func decodeFile(path string, into any, strict bool) error {
	text, err := readText(path)
	if err != nil {
		return err
	}
	data := []byte(text)
	dec := json.NewDecoder(bytes.NewReader(data))
	if strict {
		dec.DisallowUnknownFields()
	}
	if err := dec.Decode(into); err != nil {
		return jsonError(path, data, dec.InputOffset(), err)
	}
	if _, err := dec.Token(); err != io.EOF {
		return errAt(path, lineAt(data, dec.InputOffset()), "unexpected text after the JSON value")
	}
	return nil
}

// decodeArray reads a JSON array and calls check with the line of each item.
func decodeArray[T any](path string, check func(item T) string) ([]T, error) {
	text, err := readText(path)
	if err != nil {
		return nil, err
	}
	data := []byte(text)
	var raws []json.RawMessage
	if err := json.Unmarshal(data, &raws); err != nil {
		return nil, jsonError(path, data, 0, err)
	}
	items := make([]T, 0, len(raws))
	from := 0
	for i, raw := range raws {
		at := from + max(bytes.Index(data[from:], raw), 0)
		from = at + len(raw)
		line := lineAt(data, int64(at))
		var item T
		dec := json.NewDecoder(bytes.NewReader(raw))
		dec.DisallowUnknownFields()
		if err := dec.Decode(&item); err != nil {
			return nil, errAt(path, line, "item %d: %v", i+1, err)
		}
		if msg := check(item); msg != "" {
			return nil, errAt(path, line, "item %d: %s", i+1, msg)
		}
		items = append(items, item)
	}
	return items, nil
}

func loadMeta(path string, m *Meta) error {
	if err := decodeFile(path, m, true); err != nil {
		return err
	}
	if strings.TrimSpace(m.Summary) == "" || len(m.Goals) == 0 {
		return errAt(path, 1, "summary and goals are required")
	}
	for _, s := range m.Sources {
		if s.Title == "" || s.URL == "" || !slices.Contains([]string{"docs", "book", "paper", "200lab", "monsport"}, s.Kind) {
			return errAt(path, 1, "source %q needs title, url and kind docs|book|paper|200lab|monsport", s.Title)
		}
	}
	return nil
}

func loadQuiz(path string) ([]QuizItem, error) {
	return decodeArray(path, func(q QuizItem) string {
		if q.Q == "" || q.Why == "" {
			return "q and why are required"
		}
		switch q.Kind {
		case "number":
			if q.Number == nil || q.Tolerance < 0 {
				return "kind number needs number and tolerance >= 0"
			}
			return ""
		case "single", "multi":
			if len(q.Options) < 2 {
				return "needs at least 2 options"
			}
			if len(q.Answer) == 0 || (q.Kind == "single" && len(q.Answer) != 1) {
				return "single needs exactly 1 answer, multi at least 1"
			}
			seen := map[int]bool{}
			for _, a := range q.Answer {
				if a < 0 || a >= len(q.Options) || seen[a] {
					return "answer index is out of range or repeated"
				}
				seen[a] = true
			}
			return ""
		}
		return "kind must be single, multi or number"
	})
}

func loadCards(path string) ([]Card, error) {
	return decodeArray(path, func(c Card) string {
		if strings.TrimSpace(c.Front) == "" || strings.TrimSpace(c.Back) == "" {
			return "front and back are required"
		}
		return ""
	})
}

var exerciseLangs = []string{"go", "sql", "javascript", "typescript", "html", "css", "dockerfile", "yaml", "nginx", "ini", "hcl"}

func loadExercise(dir, id string) (*Exercise, error) {
	path := filepath.Join(dir, "exercise.json")
	if !exercisePattern.MatchString(id) {
		return nil, errAt(path, 1, "exercise folder %q must look like 1-slug", id)
	}
	var raw struct {
		Title  string   `json:"title"`
		Kind   string   `json:"kind"`
		File   string   `json:"file"`
		Lang   string   `json:"lang"`
		Level  int      `json:"level"`
		Prompt string   `json:"prompt"`
		Hints  []string `json:"hints"`
	}
	if err := decodeFile(path, &raw, true); err != nil {
		return nil, err
	}
	checkName := map[string]string{"go": "check_test.go", "file": "check_test.go", "sql": "check.json", "js": "check.test.mjs"}[raw.Kind]
	switch {
	case checkName == "":
		return nil, errAt(path, 1, "kind must be go, file, sql or js")
	case raw.Title == "" || raw.Prompt == "":
		return nil, errAt(path, 1, "title and prompt are required")
	case raw.Level < 1 || raw.Level > 3:
		return nil, errAt(path, 1, "level must be 1, 2 or 3")
	case !slices.Contains(exerciseLangs, raw.Lang):
		return nil, errAt(path, 1, "lang must be one of %s", strings.Join(exerciseLangs, ", "))
	case !safeFileName(raw.File) || strings.EqualFold(raw.File, checkName) || strings.EqualFold(raw.File, "go.mod"):
		return nil, errAt(path, 1, "file %q must be a plain file name that is not the check file", raw.File)
	case raw.Kind == "go" && (!strings.HasSuffix(raw.File, ".go") || strings.HasSuffix(raw.File, "_test.go")):
		return nil, errAt(path, 1, "kind go needs a .go file that is not a test")
	}
	ex := &Exercise{ID: id, Title: raw.Title, Kind: raw.Kind, File: raw.File, Lang: raw.Lang, Level: raw.Level, Hints: raw.Hints}
	if ex.Hints == nil {
		ex.Hints = []string{}
	}
	var err error
	if ex.Prompt, err = ParseBlocks(path+" (prompt)", raw.Prompt); err != nil {
		return nil, err
	}
	exts := []string{filepath.Ext(raw.File)}
	if raw.Kind == "file" {
		exts = []string{".txt", filepath.Ext(raw.File)}
	}
	if ex.Starter, err = readVariant(dir, "starter", exts); err != nil {
		return nil, err
	}
	if ex.Solution, err = readVariant(dir, "solution", exts); err != nil {
		return nil, err
	}
	if ex.Check, err = readText(filepath.Join(dir, checkName)); err != nil {
		return nil, err
	}
	return ex, nil
}

func safeFileName(name string) bool {
	return name != "" && name != "." && name != ".." && !strings.ContainsAny(name, `/\:`)
}

func readVariant(dir, base string, exts []string) (string, error) {
	for _, ext := range exts {
		path := filepath.Join(dir, base+ext)
		if _, err := os.Stat(path); err == nil {
			return readText(path)
		}
	}
	return "", errAt(filepath.Join(dir, base+exts[0]), 1, "file is missing")
}
