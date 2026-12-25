package exercise

import (
	"fmt"
	"os"
	"regexp"
	"strings"
	"testing"
)

func TestWorkflow(t *testing.T) {
	b, err := os.ReadFile("release.yml")
	if err != nil {
		t.Fatal(err)
	}
	docs, err := parseYAML(string(b))
	if err != nil || len(docs) != 1 {
		t.Fatalf("Không đọc được YAML: %v", err)
	}
	w := docs[0]
	jobs := obj(w, "jobs")
	test, pub := jobs["test"], jobs["publish"]
	if test == nil || pub == nil {
		t.Fatal("Cần hai job tên test và publish.")
	}
	var runs []string
	for _, j := range jobs {
		for _, s := range list(j, "steps") {
			if r := str(s, "run"); r != "" {
				runs = append(runs, r)
			}
		}
	}
	t.Run("sự kiện an toàn cho PR", func(t *testing.T) {
		on := fmt.Sprint(get(w, "on"))
		if strings.Contains(on, "pull_request_target") {
			t.Error("pull_request_target chạy code của PR trong quyền của repo.")
		}
		if !strings.Contains(on, "pull_request") || !strings.Contains(on, "push") {
			t.Error("Cần cả pull_request (để test PR) và push.")
		}
		if fmt.Sprint(get(w, "on", "push", "branches")) != "[main]" {
			t.Error("on.push.branches phải là [main].")
		}
	})
	t.Run("quyền tối thiểu cho job test", func(t *testing.T) {
		if fmt.Sprint(get(w, "permissions")) != "map[contents:read]" {
			t.Errorf("permissions ở đầu file muốn đúng contents: read, nhận %v", get(w, "permissions"))
		}
		if p := get(test, "permissions"); p != nil && (strings.Contains(fmt.Sprint(p), "write")) {
			t.Errorf("Job test chạy code chưa duyệt, không được có quyền ghi: %v", p)
		}
	})
	t.Run("publish sau test và chỉ ở main", func(t *testing.T) {
		if n := fmt.Sprint(get(pub, "needs")); n != "test" && n != "[test]" {
			t.Error("publish thiếu needs: test.")
		}
		c := str(pub, "if")
		if !strings.Contains(c, "refs/heads/main") || strings.Contains(c, "||") || strings.Contains(c, "always()") || strings.Contains(c, "!=") {
			t.Error("publish cần if: github.ref == 'refs/heads/main', không kèm điều kiện nới lỏng.")
		}
		p := obj(pub, "permissions")
		for k, v := range map[string]string{"contents": "read", "id-token": "write", "attestations": "write"} {
			if p[k] != v {
				t.Errorf("Job publish cần %s: %s, nhận %v", k, v, p[k])
			}
		}
		for k, v := range p {
			if k != "id-token" && k != "attestations" && v == "write" {
				t.Errorf("Quyền %s: write không cần cho việc này.", k)
			}
		}
	})
	t.Run("cài đúng lockfile và không chạy script cài đặt", func(t *testing.T) {
		install := regexp.MustCompile(`\bnpm\s+(install|i|add)\b`)
		ci := 0
		for _, r := range runs {
			if install.MatchString(r) {
				t.Errorf("%q có thể đổi phiên bản so với lockfile. Dùng npm ci.", r)
			}
			if strings.Contains(r, "npm ci") {
				ci++
				if !strings.Contains(r, "--ignore-scripts") {
					t.Errorf("%q thiếu --ignore-scripts.", r)
				}
			}
		}
		if ci < 2 {
			t.Error("Cả hai job đều cần cài bằng npm ci --ignore-scripts.")
		}
	})
	t.Run("không đưa dữ liệu PR vào lệnh hay checkout", func(t *testing.T) {
		for _, r := range runs {
			if strings.Contains(r, "${{ github.event") || strings.Contains(r, "github.head_ref") {
				t.Errorf("%q chèn dữ liệu người ngoài vào shell.", r)
			}
		}
		for _, j := range jobs {
			for _, s := range list(j, "steps") {
				if strings.Contains(str(s, "with", "ref"), "head") {
					t.Error("Đừng tự checkout head của PR: với pull_request, checkout mặc định là đủ.")
				}
			}
		}
	})
	t.Run("action ghim SHA và có attestation sau khi build", func(t *testing.T) {
		sha := regexp.MustCompile(`@[0-9a-f]{40}$`)
		for name, j := range jobs {
			for _, s := range list(j, "steps") {
				if u := str(s, "uses"); u != "" && !sha.MatchString(u) {
					t.Errorf("Job %s dùng %s. Ghim SHA 40 ký tự.", name, u)
				}
			}
		}
		built, attested := false, false
		for _, s := range list(pub, "steps") {
			if strings.Contains(str(s, "run"), "npm run build") {
				built = true
			}
			if strings.HasPrefix(str(s, "uses"), "actions/attest-build-provenance@") {
				attested = built && str(s, "with", "subject-path") == "dist/app.tgz"
			}
		}
		if !attested {
			t.Error("Job publish cần bước attest-build-provenance cho dist/app.tgz, đặt SAU npm run build.")
		}
	})
}

// ---- Bộ đọc YAML tối giản (đủ cho bài này, không cần thư viện ngoài) ----

type yline struct {
	n, indent int
	text      string
}

type yparser struct {
	lines []yline
	pos   int
}

func stripComment(s string) string {
	var q byte
	for i := 0; i < len(s); i++ {
		c := s[i]
		switch {
		case q != 0:
			if c == q {
				q = 0
			}
		case (c == '"' || c == '\'') && (i == 0 || strings.IndexByte(" [{,:-", s[i-1]) >= 0):
			q = c
		case c == '#' && (i == 0 || s[i-1] == ' '):
			return s[:i]
		}
	}
	return s
}

func isItem(s string) bool { return s == "-" || strings.HasPrefix(s, "- ") }

func splitKey(s string) (string, string, bool) {
	if strings.HasPrefix(s, "[") || strings.HasPrefix(s, "{") {
		return "", "", false
	}
	i := strings.Index(s, ": ")
	if i < 0 {
		if !strings.HasSuffix(s, ":") {
			return "", "", false
		}
		i = len(s) - 1
	}
	return strings.Trim(s[:i], `"'`), strings.TrimSpace(s[i+1:]), true
}

// parseYAML trả về mỗi tài liệu (ngăn bởi ---) thành một giá trị.
func parseYAML(src string) (docs []any, err error) {
	var cur []yline
	flush := func() error {
		if len(cur) == 0 {
			return nil
		}
		p := &yparser{lines: cur}
		v, err := p.node(cur[0].indent)
		if err != nil {
			return err
		}
		if p.pos < len(p.lines) {
			return fmt.Errorf("dòng %d: thụt lề không khớp", p.lines[p.pos].n)
		}
		docs = append(docs, v)
		cur = nil
		return nil
	}
	raw := strings.Split(strings.ReplaceAll(src, "\r\n", "\n"), "\n")
	for i := 0; i < len(raw); i++ {
		line := strings.TrimRight(stripComment(raw[i]), " \t")
		body := strings.TrimLeft(line, " ")
		if body == "" {
			continue
		}
		if strings.HasPrefix(body, "\t") {
			return nil, fmt.Errorf("dòng %d: YAML không cho dùng Tab để thụt lề, hãy dùng dấu cách", i+1)
		}
		if line == "---" {
			if err := flush(); err != nil {
				return nil, err
			}
			continue
		}
		indent := len(line) - len(body)
		// Khối chữ nhiều dòng: "key: |" hoặc "key: >".
		if strings.HasSuffix(body, ": |") || strings.HasSuffix(body, ": >") || strings.HasSuffix(body, ": |-") || strings.HasSuffix(body, ": >-") {
			col := indent
			for t := body; isItem(t); {
				t2 := strings.TrimLeft(t[1:], " ")
				col += len(t) - len(t2)
				t = t2
			}
			var block []string
			for i+1 < len(raw) {
				next := raw[i+1]
				t := strings.TrimLeft(next, " ")
				if t != "" && len(next)-len(t) <= col {
					break
				}
				block = append(block, t)
				i++
			}
			key := body[:strings.LastIndex(body, ": ")]
			body = key + ": '" + strings.TrimSpace(strings.Join(block, "\n")) + "'"
		}
		cur = append(cur, yline{i + 1, indent, body})
	}
	if err := flush(); err != nil {
		return nil, err
	}
	return docs, nil
}

func (p *yparser) node(indent int) (any, error) {
	l := p.lines[p.pos]
	if isItem(l.text) {
		list := []any{}
		for p.pos < len(p.lines) && p.lines[p.pos].indent == indent && isItem(p.lines[p.pos].text) {
			l = p.lines[p.pos]
			rest := strings.TrimLeft(l.text[1:], " ")
			var v any
			var err error
			if rest == "" {
				p.pos++
				if p.pos < len(p.lines) && p.lines[p.pos].indent > indent {
					v, err = p.node(p.lines[p.pos].indent)
				}
			} else if _, _, ok := splitKey(rest); ok || isItem(rest) {
				col := indent + len(l.text) - len(rest)
				p.lines[p.pos] = yline{l.n, col, rest}
				v, err = p.node(col)
			} else {
				p.pos++
				v, err = scalar(rest, l.n)
			}
			if err != nil {
				return nil, err
			}
			list = append(list, v)
		}
		return list, nil
	}
	if _, _, ok := splitKey(l.text); !ok {
		p.pos++
		return scalar(l.text, l.n)
	}
	m := map[string]any{}
	for p.pos < len(p.lines) && p.lines[p.pos].indent == indent && !isItem(p.lines[p.pos].text) {
		l = p.lines[p.pos]
		key, rest, ok := splitKey(l.text)
		if !ok {
			return nil, fmt.Errorf("dòng %d: muốn dạng \"khóa: giá trị\", nhận %q", l.n, l.text)
		}
		if _, dup := m[key]; dup {
			return nil, fmt.Errorf("dòng %d: khóa %q bị viết hai lần", l.n, key)
		}
		p.pos++
		var v any
		var err error
		if rest != "" {
			v, err = scalar(rest, l.n)
		} else if p.pos < len(p.lines) {
			next := p.lines[p.pos]
			if next.indent > indent || (next.indent == indent && isItem(next.text)) {
				v, err = p.node(next.indent)
			}
		}
		if err != nil {
			return nil, err
		}
		m[key] = v
	}
	if p.pos < len(p.lines) && p.lines[p.pos].indent > indent {
		return nil, fmt.Errorf("dòng %d: thụt lề sâu hơn mức cho phép", p.lines[p.pos].n)
	}
	return m, nil
}

func scalar(s string, n int) (any, error) {
	if s == "" || s == "~" || s == "null" {
		return nil, nil
	}
	if s[0] == '[' || s[0] == '{' {
		v, rest, err := flow(s)
		if err != nil || strings.TrimSpace(rest) != "" {
			return nil, fmt.Errorf("dòng %d: danh sách hoặc map viết liền bị sai cú pháp", n)
		}
		return v, nil
	}
	if s[0] == '"' || s[0] == '\'' {
		if len(s) < 2 || s[len(s)-1] != s[0] {
			return nil, fmt.Errorf("dòng %d: thiếu dấu nháy đóng", n)
		}
		return s[1 : len(s)-1], nil
	}
	return s, nil
}

func flow(s string) (any, string, error) {
	s = strings.TrimLeft(s, " ")
	bad := fmt.Errorf("sai cú pháp")
	if s == "" {
		return nil, "", bad
	}
	switch s[0] {
	case '[', '{':
		isMap := s[0] == '{'
		end := byte(']')
		if isMap {
			end = '}'
		}
		list, m := []any{}, map[string]any{}
		s = strings.TrimLeft(s[1:], " ")
		for {
			if s == "" {
				return nil, "", bad
			}
			if s[0] == end {
				if isMap {
					return m, s[1:], nil
				}
				return list, s[1:], nil
			}
			v, rest, err := flow(s)
			if err != nil {
				return nil, "", err
			}
			rest = strings.TrimLeft(rest, " ")
			if isMap {
				if !strings.HasPrefix(rest, ":") {
					return nil, "", bad
				}
				val, r2, err := flow(rest[1:])
				if err != nil {
					return nil, "", err
				}
				m[fmt.Sprint(v)] = val
				rest = strings.TrimLeft(r2, " ")
			} else {
				list = append(list, v)
			}
			if strings.HasPrefix(rest, ",") {
				rest = strings.TrimLeft(rest[1:], " ")
			} else if rest == "" || rest[0] != end {
				return nil, "", bad
			}
			s = rest
		}
	case '"', '\'':
		i := strings.IndexByte(s[1:], s[0])
		if i < 0 {
			return nil, "", bad
		}
		return s[1 : i+1], s[i+2:], nil
	}
	i := 0
	for i < len(s) && strings.IndexByte(",]}", s[i]) < 0 && !(s[i] == ':' && (i+1 == len(s) || s[i+1] == ' ')) {
		i++
	}
	return strings.TrimSpace(s[:i]), s[i:], nil
}

// get đi theo đường dẫn khóa, trả nil nếu không có.
func get(v any, path ...string) any {
	for _, k := range path {
		m, _ := v.(map[string]any)
		v = m[k]
	}
	return v
}

func str(v any, path ...string) string {
	s, _ := get(v, path...).(string)
	return s
}

func list(v any, path ...string) []any {
	l, _ := get(v, path...).([]any)
	return l
}

func obj(v any, path ...string) map[string]any {
	m, _ := get(v, path...).(map[string]any)
	return m
}
