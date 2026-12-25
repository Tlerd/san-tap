package content

import (
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

var pathTracks = []Track{{ID: "t", Lessons: []LessonEntry{{ID: "a"}, {ID: "b"}}}}

func writePaths(t *testing.T, dir, src string) {
	t.Helper()
	if err := os.WriteFile(filepath.Join(dir, "paths.json"), []byte(src), 0o600); err != nil {
		t.Fatal(err)
	}
}

func TestLoadPaths(t *testing.T) {
	dir := t.TempDir()
	got, err := LoadPaths(dir, pathTracks)
	if err != nil || got == nil || len(got) != 0 {
		t.Fatalf("missing file: want empty list, got %v %v", got, err)
	}
	// Một bài nằm ở hai hướng là bình thường.
	writePaths(t, dir, `{"paths":[{"id":"x","title":"X","summary":"s","steps":[{"title":"B1","outcome":"o","lessons":["b","a"]}]},{"id":"y","title":"Y","summary":"s","steps":[{"title":"B1","outcome":"o","lessons":["a"]}]}]}`)
	got, err = LoadPaths(dir, pathTracks)
	if err != nil || len(got) != 2 || strings.Join(got[0].Steps[0].Lessons, ",") != "b,a" {
		t.Fatalf("got %+v %v", got, err)
	}
	cases := []struct{ name, steps, want string }{
		{"unknown id", `{"title":"B1","outcome":"o","lessons":["a","zz"]}`, `unknown lesson id "zz"`},
		{"repeated in one path", `{"title":"B1","outcome":"o","lessons":["a"]},{"title":"B2","outcome":"o","lessons":["a"]}`, `lesson "a" is repeated`},
		{"unknown field", `{"title":"B1","outcome":"o","lesson":["a"]}`, "invalid JSON"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			writePaths(t, dir, `{"paths":[{"id":"x","title":"X","summary":"s","steps":[`+c.steps+`]}]}`)
			_, err := LoadPaths(dir, pathTracks)
			if err == nil || !strings.Contains(err.Error(), c.want) || !strings.Contains(err.Error(), "paths.json:") {
				t.Fatalf("want %q, got %v", c.want, err)
			}
		})
	}
}

func TestLibraryReloadsPaths(t *testing.T) {
	dir := t.TempDir()
	tracks := `{"tracks":[{"id":"t","title":"T","level":"Nền","summary":"s","lessons":[{"id":"a","title":"A"}]}]}`
	if err := os.WriteFile(filepath.Join(dir, "tracks.json"), []byte(tracks), 0o600); err != nil {
		t.Fatal(err)
	}
	now := time.Now()
	lib := NewLibrary(dir, func() time.Time { return now }, slog.New(slog.NewTextHandler(io.Discard, nil)))
	read := func() string {
		now = now.Add(time.Second)
		var ids []string
		for _, p := range lib.Snapshot().Paths {
			ids = append(ids, p.ID)
		}
		return strings.Join(ids, ",")
	}
	if got := read(); got != "" {
		t.Fatalf("no file: %q", got)
	}
	writePaths(t, dir, `{"paths":[{"id":"x","title":"X","summary":"s","steps":[{"title":"B","outcome":"o","lessons":["a"]}]}]}`)
	if got := read(); got != "x" {
		t.Fatalf("new file: %q", got)
	}
	writePaths(t, dir, `{"paths":[`)
	if got := read(); got != "x" {
		t.Fatalf("half written file must keep the old list: %q", got)
	}
}
