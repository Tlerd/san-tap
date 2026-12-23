package content

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const sample = "# doan\n\n## Tiêu đề\n\nDòng một\ndòng hai.\n\n:::predict\nq: Hỏi?\n- a\n* b\nwhy: vì\n:::\n\n:::sim double-booking {\"lock\": false}\nThử đi.\n:::\n\n# hieu\n\n| a | b |\n|---|---|\n| `x|y` | 2 |\n\n1. một\n2. hai\n   nối tiếp\n\n> trích\n\n:::key\n```go\n:::\n```\n:::\n\n# lam-theo\n\n:::walk go a.go\nx\n\ty\n---\n1-2 | hai dòng\n:::\n\n:::parsons go\nprompt: Xếp\na\n\tb\n:::\n"

func TestParseLesson(t *testing.T) {
	stages, err := ParseLesson("lesson.md", sample)
	if err != nil {
		t.Fatal(err)
	}
	raw, _ := json.Marshal(stages)
	got := string(raw)
	for _, want := range []string{
		`{"type":"h2","text":"Tiêu đề"}`,
		`{"type":"p","text":"Dòng một dòng hai."}`,
		`{"type":"predict","q":"Hỏi?","options":[{"text":"a","correct":false},{"text":"b","correct":true}],"why":"vì"}`,
		`{"type":"sim","id":"double-booking","props":{"lock":false},"task":"Thử đi."}`,
		`{"type":"table","header":["a","b"],"rows":[["` + "`x|y`" + `","2"]]}`,
		`{"type":"ol","items":["một","hai nối tiếp"]}`,
		`{"type":"quote","text":"trích"}`,
		`{"type":"key","blocks":[{"type":"code","lang":"go","text":":::"}]}`,
		`{"type":"walk","lang":"go","title":"a.go","text":"x\n\ty","steps":[{"from":1,"to":2,"text":"hai dòng"}]}`,
		`{"type":"parsons","lang":"go","prompt":"Xếp","lines":["a","\tb"]}`,
	} {
		if !strings.Contains(got, want) {
			t.Errorf("missing %s in\n%s", want, got)
		}
	}
}

func TestParseErrors(t *testing.T) {
	cases := []struct{ name, src, want string }{
		{"stage order", "# hieu\n", `f:1: unexpected stage "hieu"`},
		{"missing stage", "# doan\n\n# hieu\n", "missing stage # lam-theo"},
		{"two answers", "# doan\n:::predict\nq: a\n* b\n* c\nwhy: d\n:::\n", "f:2: :::predict needs exactly one * option, found 2"},
		{"walk range", "# doan\n:::walk go\nx\n---\n3 | no\n:::\n", "f:5: walk range 3-3 is outside the code (1 lines)"},
		{"no language", "# doan\n```\nx\n```\n", "f:2: a code fence needs a language"},
		{"unclosed", "# doan\n:::key\nx\n", "f:2: :::key is never closed"},
		{"inside directive", "# doan\n:::key\n\n```\n```\n:::\n", "f:4: a code fence needs a language"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			_, err := ParseLesson("f", c.src)
			if err == nil || !strings.Contains(err.Error(), c.want) {
				t.Fatalf("want %q, got %v", c.want, err)
			}
		})
	}
}

func TestJSONErrorHasLine(t *testing.T) {
	path := filepath.Join(t.TempDir(), "quiz.json")
	src := "[\n {\"kind\":\"single\",\"q\":\"a\",\"options\":[\"x\",\"y\"],\"answer\":[0],\"why\":\"w\"},\n {\"kind\":\"single\",\"q\":\"a\",\"options\":[\"x\",\"y\"],\"answer\":[5],\"why\":\"w\"}\n]\n"
	if err := os.WriteFile(path, []byte(src), 0o600); err != nil {
		t.Fatal(err)
	}
	_, err := loadQuiz(path)
	if err == nil || !strings.Contains(err.Error(), "quiz.json:3: item 2:") {
		t.Fatalf("got %v", err)
	}
}

func TestExemplarLesson(t *testing.T) {
	l, err := LoadLesson("../../../content", "transaction")
	if err != nil {
		t.Fatal(err)
	}
	if len(l.Stages) != 3 || len(l.Exercises) != 2 || len(l.Quiz) != 6 || len(l.Cards) != 6 {
		t.Fatalf("stages=%d exercises=%d quiz=%d cards=%d", len(l.Stages), len(l.Exercises), len(l.Quiz), len(l.Cards))
	}
}
