package content

import (
	"encoding/json"
	"regexp"
	"strconv"
	"strings"
)

var (
	olItem    = regexp.MustCompile(`^\d+\.\s+`)
	tableRule = regexp.MustCompile(`^\|?[\s:|-]*-[\s:|-]*$`)
	fenceHead = regexp.MustCompile("^```([A-Za-z0-9+#_-]+)(?:\\s+title=\"([^\"]*)\")?\\s*$")
	walkStep  = regexp.MustCompile(`^(\d+)(?:\s*-\s*(\d+))?\s*\|\s*(.+)$`)
)

var stageIDs = []string{"doan", "hieu", "lam-theo"}

// ParseLesson parses lesson.md. file is only used in error messages.
func ParseLesson(file, src string) ([]Stage, error) {
	p := newParser(file, src)
	var stages []Stage
	for p.pos < len(p.lines) {
		line := p.lines[p.pos]
		if strings.TrimSpace(line) == "" {
			p.pos++
			continue
		}
		if id, ok := strings.CutPrefix(line, "# "); ok {
			id = strings.TrimSpace(id)
			if len(stages) >= len(stageIDs) || id != stageIDs[len(stages)] {
				return nil, p.fail(p.pos, "unexpected stage %q: stages must be exactly # doan, # hieu, # lam-theo in this order", id)
			}
			stages = append(stages, Stage{ID: id, Blocks: []Block{}})
			p.pos++
			continue
		}
		if len(stages) == 0 {
			return nil, p.fail(p.pos, "text before the first stage line (# doan)")
		}
		b, err := p.block(true)
		if err != nil {
			return nil, err
		}
		last := &stages[len(stages)-1]
		last.Blocks = append(last.Blocks, b)
	}
	if len(stages) != len(stageIDs) {
		return nil, p.fail(len(p.lines)-1, "missing stage # %s", stageIDs[len(stages)])
	}
	return stages, nil
}

// ParseBlocks parses Markdown without stages or directives (exercise prompts).
func ParseBlocks(file, src string) ([]Block, error) {
	return newParser(file, src).all(false)
}

type parser struct {
	file   string
	lines  []string
	pos    int
	offset int // line number of lines[0] in the file, zero based
}

func newParser(file, src string) *parser {
	src = strings.TrimPrefix(src, "\ufeff")
	return &parser{file: file, lines: strings.Split(strings.ReplaceAll(src, "\r\n", "\n"), "\n")}
}

func (p *parser) fail(pos int, format string, args ...any) error {
	return errAt(p.file, p.offset+pos+1, format, args...)
}

func (p *parser) head(typ string, pos int) Head { return Head{Type: typ, Line: p.offset + pos + 1} }

func (p *parser) all(directives bool) ([]Block, error) {
	blocks := []Block{}
	for p.pos < len(p.lines) {
		if strings.TrimSpace(p.lines[p.pos]) == "" {
			p.pos++
			continue
		}
		b, err := p.block(directives)
		if err != nil {
			return nil, err
		}
		blocks = append(blocks, b)
	}
	return blocks, nil
}

func startsBlock(line string) bool {
	t := strings.TrimSpace(line)
	return t == "" || strings.HasPrefix(line, "#") || strings.HasPrefix(line, "```") ||
		strings.HasPrefix(line, ":::") || strings.HasPrefix(line, ">") || strings.HasPrefix(line, "|") ||
		strings.HasPrefix(line, "- ") || olItem.MatchString(line)
}

func (p *parser) block(directives bool) (Block, error) {
	start := p.pos
	line := p.lines[start]
	switch {
	case strings.HasPrefix(line, ":::"):
		if !directives {
			return nil, p.fail(start, "a ::: directive is not allowed here")
		}
		return p.directive()
	case strings.HasPrefix(line, "```"):
		return p.code()
	case strings.HasPrefix(line, "## "), strings.HasPrefix(line, "### "):
		marks, text, _ := strings.Cut(line, " ")
		p.pos++
		return &TextBlock{p.head("h"+strconv.Itoa(len(marks)), start), strings.TrimSpace(text)}, nil
	case strings.HasPrefix(line, "#"):
		return nil, p.fail(start, "unsupported heading: use ## or ###")
	case strings.HasPrefix(line, ">"):
		var parts []string
		for p.pos < len(p.lines) && strings.HasPrefix(p.lines[p.pos], ">") {
			parts = append(parts, strings.TrimSpace(p.lines[p.pos][1:]))
			p.pos++
		}
		return &TextBlock{p.head("quote", start), strings.TrimSpace(strings.Join(parts, " "))}, nil
	case strings.HasPrefix(line, "|"):
		return p.table()
	case strings.HasPrefix(line, "- "), olItem.MatchString(line):
		return p.list()
	case strings.HasPrefix(line, "!["):
		return nil, p.fail(start, "images are not supported")
	}
	parts := []string{strings.TrimSpace(line)}
	for p.pos++; p.pos < len(p.lines) && !startsBlock(p.lines[p.pos]); p.pos++ {
		parts = append(parts, strings.TrimSpace(p.lines[p.pos]))
	}
	return &TextBlock{p.head("p", start), strings.Join(parts, " ")}, nil
}

func (p *parser) code() (Block, error) {
	start := p.pos
	m := fenceHead.FindStringSubmatch(p.lines[start])
	if m == nil {
		return nil, p.fail(start, "a code fence needs a language, like ```go or ```go title=\"a.go\"")
	}
	for p.pos++; p.pos < len(p.lines); p.pos++ {
		if strings.TrimRight(p.lines[p.pos], " \t") == "```" {
			text := strings.Join(p.lines[start+1:p.pos], "\n")
			p.pos++
			return &CodeBlock{p.head("code", start), m[1], m[2], text}, nil
		}
	}
	return nil, p.fail(start, "code fence is never closed")
}

func (p *parser) list() (Block, error) {
	start := p.pos
	ordered := olItem.MatchString(p.lines[start])
	typ := "ul"
	if ordered {
		typ = "ol"
	}
	var items []string
	for ; p.pos < len(p.lines); p.pos++ {
		line := p.lines[p.pos]
		trimmed := strings.TrimSpace(line)
		switch {
		case !ordered && strings.HasPrefix(line, "- "):
			items = append(items, strings.TrimSpace(line[2:]))
		case ordered && olItem.MatchString(line):
			items = append(items, strings.TrimSpace(olItem.ReplaceAllString(line, "")))
		case trimmed != "" && (strings.HasPrefix(line, " ") || strings.HasPrefix(line, "\t")):
			if strings.HasPrefix(trimmed, "- ") || olItem.MatchString(trimmed) {
				return nil, p.fail(p.pos, "nested lists are not supported")
			}
			items[len(items)-1] += " " + trimmed
		default:
			return &ListBlock{p.head(typ, start), items}, nil
		}
	}
	return &ListBlock{p.head(typ, start), items}, nil
}

func (p *parser) table() (Block, error) {
	start := p.pos
	var rows [][]string
	for ; p.pos < len(p.lines) && strings.HasPrefix(p.lines[p.pos], "|"); p.pos++ {
		if p.pos == start+1 {
			if !tableRule.MatchString(strings.TrimSpace(p.lines[p.pos])) {
				break
			}
			continue
		}
		cells := splitRow(p.lines[p.pos])
		if len(rows) > 0 && len(cells) != len(rows[0]) {
			return nil, p.fail(p.pos, "table row has %d cells, the header has %d", len(cells), len(rows[0]))
		}
		rows = append(rows, cells)
	}
	if p.pos < start+2 {
		return nil, p.fail(start, "a table needs a header row and a |---| row")
	}
	return &TableBlock{p.head("table", start), rows[0], append([][]string{}, rows[1:]...)}, nil
}

// splitRow cuts a table row on "|", but not on "\|" or on a pipe inside backticks.
func splitRow(line string) []string {
	line = strings.TrimSpace(line)
	line = strings.TrimPrefix(line, "|")
	if strings.HasSuffix(line, "|") && !strings.HasSuffix(line, `\|`) {
		line = strings.TrimSuffix(line, "|")
	}
	var cells []string
	var cell strings.Builder
	inCode := false
	for i := 0; i < len(line); i++ {
		switch c := line[i]; {
		case c == '\\' && i+1 < len(line) && line[i+1] == '|':
			cell.WriteByte('|')
			i++
		case c == '|' && !inCode:
			cells = append(cells, strings.TrimSpace(cell.String()))
			cell.Reset()
		default:
			if c == '`' {
				inCode = !inCode
			}
			cell.WriteByte(c)
		}
	}
	return append(cells, strings.TrimSpace(cell.String()))
}

// directive reads ":::name args" up to its closing ":::" line.
func (p *parser) directive() (Block, error) {
	start := p.pos
	name, args, _ := strings.Cut(strings.TrimSpace(p.lines[start][3:]), " ")
	args = strings.TrimSpace(args)
	markdown := name == "monsport" || name == "pitfall" || name == "key"
	end, inFence := -1, false
	for i := start + 1; i < len(p.lines); i++ {
		if markdown && strings.HasPrefix(p.lines[i], "```") {
			inFence = !inFence
		}
		if !inFence && strings.TrimRight(p.lines[i], " \t") == ":::" {
			end = i
			break
		}
		if !inFence && name != "walk" && strings.HasPrefix(p.lines[i], ":::") {
			return nil, p.fail(i, "directive inside :::%s: close the first one with a ::: line", name)
		}
	}
	if end < 0 {
		return nil, p.fail(start, ":::%s is never closed", name)
	}
	body := p.lines[start+1 : end]
	p.pos = end + 1

	inner := func() ([]Block, error) {
		sub := &parser{file: p.file, lines: body, offset: p.offset + start + 1}
		return sub.all(false)
	}
	switch name {
	case "predict":
		return p.predict(start, body)
	case "sim", "scene":
		return p.embed(name, args, start, body)
	case "walk":
		return p.walk(args, start, body)
	case "parsons":
		return p.parsons(args, start, body)
	case "monsport":
		if args == "" {
			return nil, p.fail(start, ":::monsport needs a repo-relative path")
		}
		blocks, err := inner()
		return &MonsportBlock{p.head(name, start), args, blocks}, err
	case "pitfall":
		if args == "" {
			return nil, p.fail(start, ":::pitfall needs a title")
		}
		blocks, err := inner()
		return &PitfallBlock{p.head(name, start), args, blocks}, err
	case "key":
		blocks, err := inner()
		return &KeyBlock{p.head(name, start), blocks}, err
	}
	return nil, p.fail(start, "unknown directive :::%s", name)
}

func (p *parser) predict(start int, body []string) (Block, error) {
	b := &PredictBlock{Head: p.head("predict", start)}
	var q, why []string
	section := ""
	correct := 0
	for i, line := range body {
		at := start + 1 + i
		switch {
		case section == "" && strings.TrimSpace(line) == "":
		case section == "" && strings.HasPrefix(line, "q:"):
			section, q = "q", append(q, line[2:])
		case (section == "q" || section == "options") && (strings.HasPrefix(line, "- ") || strings.HasPrefix(line, "* ")):
			section = "options"
			right := line[0] == '*'
			if right {
				correct++
			}
			b.Options = append(b.Options, Option{strings.TrimSpace(line[2:]), right})
		case section == "options" && strings.HasPrefix(line, "why:"):
			section, why = "why", append(why, line[4:])
		case section == "q":
			q = append(q, line)
		case section == "why":
			why = append(why, line)
		case strings.TrimSpace(line) != "":
			return nil, p.fail(at, "unexpected line in :::predict (want q:, then - or * options, then why:)")
		}
	}
	b.Q, b.Why = joinText(q), joinText(why)
	switch {
	case b.Q == "":
		return nil, p.fail(start, ":::predict has no q: line")
	case len(b.Options) < 2:
		return nil, p.fail(start, ":::predict needs at least 2 options")
	case correct != 1:
		return nil, p.fail(start, ":::predict needs exactly one * option, found %d", correct)
	case b.Why == "":
		return nil, p.fail(start, ":::predict has no why: line")
	}
	return b, nil
}

// joinText joins wrapped lines and keeps blank lines as paragraph breaks.
func joinText(lines []string) string {
	var paras []string
	var cur []string
	for _, l := range append(lines, "") {
		if t := strings.TrimSpace(l); t != "" {
			cur = append(cur, t)
		} else if len(cur) > 0 {
			paras, cur = append(paras, strings.Join(cur, " ")), nil
		}
	}
	return strings.Join(paras, "\n\n")
}

func (p *parser) embed(name, args string, start int, body []string) (Block, error) {
	id, rawProps, _ := strings.Cut(args, " ")
	if id == "" {
		return nil, p.fail(start, ":::%s needs an id", name)
	}
	props := map[string]any{}
	if raw := strings.TrimSpace(rawProps); raw != "" {
		if err := json.Unmarshal([]byte(raw), &props); err != nil || props == nil {
			return nil, p.fail(start, ":::%s props must be a JSON object", name)
		}
	}
	return &EmbedBlock{p.head(name, start), id, props, joinText(body)}, nil
}

func (p *parser) walk(args string, start int, body []string) (Block, error) {
	lang, title, _ := strings.Cut(args, " ")
	if lang == "" {
		return nil, p.fail(start, ":::walk needs a language")
	}
	sep := -1
	for i, l := range body {
		if strings.TrimRight(l, " \t") == "---" {
			sep = i // the last one wins, so YAML samples can hold ---
		}
	}
	if sep < 0 {
		return nil, p.fail(start, ":::walk needs a --- line between code and steps")
	}
	code := body[:sep]
	b := &WalkBlock{Head: p.head("walk", start), Lang: lang, Title: strings.TrimSpace(title), Text: strings.Join(code, "\n")}
	for i := sep + 1; i < len(body); i++ {
		if strings.TrimSpace(body[i]) == "" {
			continue
		}
		at := start + 1 + i
		m := walkStep.FindStringSubmatch(body[i])
		if m == nil {
			return nil, p.fail(at, "walk step must look like \"3-5 | text\"")
		}
		from, _ := strconv.Atoi(m[1])
		to := from
		if m[2] != "" {
			to, _ = strconv.Atoi(m[2])
		}
		if from < 1 || to < from || to > len(code) {
			return nil, p.fail(at, "walk range %d-%d is outside the code (%d lines)", from, to, len(code))
		}
		b.Steps = append(b.Steps, Step{from, to, strings.TrimSpace(m[3])})
	}
	if len(b.Steps) == 0 {
		return nil, p.fail(start, ":::walk has no steps")
	}
	return b, nil
}

func (p *parser) parsons(lang string, start int, body []string) (Block, error) {
	if lang == "" {
		return nil, p.fail(start, ":::parsons needs a language")
	}
	b := &ParsonsBlock{Head: p.head("parsons", start), Lang: lang, Lines: []string{}}
	for _, l := range body {
		switch {
		case strings.TrimSpace(l) == "":
		case b.Prompt == "" && strings.HasPrefix(l, "prompt:"):
			b.Prompt = strings.TrimSpace(l[len("prompt:"):])
		case b.Prompt == "":
			return nil, p.fail(start+1, ":::parsons must start with prompt:")
		default:
			b.Lines = append(b.Lines, strings.TrimRight(l, " \t"))
		}
	}
	if b.Prompt == "" || len(b.Lines) < 2 {
		return nil, p.fail(start, ":::parsons needs a prompt: line and at least 2 code lines")
	}
	return b, nil
}
