package exercise

import (
	"fmt"
	"os"
	"regexp"
	"strconv"
	"strings"
	"testing"
)

func TestGitOps(t *testing.T) {
	b, err := os.ReadFile("gitops.yaml")
	if err != nil {
		t.Fatal(err)
	}
	docs, err := parseYAML(string(b))
	if err != nil {
		t.Fatalf("Không đọc được YAML: %v", err)
	}
	kind := map[string]any{}
	for _, d := range docs {
		kind[str(d, "kind")] = d
	}
	app, job, dep := kind["Application"], kind["Job"], kind["Deployment"]
	if app == nil || job == nil || dep == nil || kind["HorizontalPodAutoscaler"] == nil {
		t.Fatal("Cần giữ Application, Job, Deployment và HorizontalPodAutoscaler.")
	}
	container := func(d any) any {
		c := list(d, "spec", "template", "spec", "containers")
		if len(c) == 0 {
			t.Fatal("thiếu containers")
		}
		return c[0]
	}

	t.Run("Application đồng bộ đúng thư mục", func(t *testing.T) {
		if p := str(app, "spec", "source", "path"); p != "overlays/prod" {
			t.Errorf("source.path là %q, production phải đọc overlays/prod", p)
		}
		for _, k := range []string{"prune", "selfHeal"} {
			if str(app, "spec", "syncPolicy", "automated", k) != "true" {
				t.Errorf("thiếu syncPolicy.automated.%s: true. Mặc định là tắt", k)
			}
		}
	})
	t.Run("không có bí mật trong Git", func(t *testing.T) {
		if kind["Secret"] != nil {
			t.Error("còn đối tượng Secret trong Git: ai đọc repo cũng đọc được")
		}
		if strings.Contains(string(b), "SanCauLong123") {
			t.Error("mật khẩu vẫn còn trong file")
		}
		for name, d := range map[string]any{"Job": job, "Deployment": dep} {
			ok := false
			for _, e := range list(container(d), "env") {
				if str(e, "name") == "DATABASE_URL" && str(e, "valueFrom", "secretKeyRef", "name") == "booking-db" && str(e, "valueFrom", "secretKeyRef", "key") == "url" {
					ok = true
				}
			}
			if !ok {
				t.Errorf("%s cần DATABASE_URL lấy từ secretKeyRef booking-db, khóa url", name)
			}
		}
	})
	t.Run("migration chạy trước app", func(t *testing.T) {
		wave := func(d any) int {
			s := str(d, "metadata", "annotations", "argocd.argoproj.io/sync-wave")
			if s == "" {
				return 0
			}
			n, err := strconv.Atoi(s)
			if err != nil {
				t.Errorf("sync-wave %q không phải số nguyên", s)
			}
			return n
		}
		if j, d := wave(job), wave(dep); j >= d {
			t.Errorf("Job ở wave %d, Deployment ở wave %d: số của Job phải nhỏ hơn, cùng wave thì không có gì đảm bảo migration xong trước", j, d)
		}
		if p := str(job, "spec", "template", "spec", "restartPolicy"); p != "Never" {
			t.Errorf("restartPolicy của Job là %q, muốn Never", p)
		}
	})
	t.Run("image có tag cố định và giống nhau", func(t *testing.T) {
		j, d := str(container(job), "image"), str(container(dep), "image")
		tagged := regexp.MustCompile(`(:[\w][\w.-]*|@sha256:[0-9a-f]+)$`)
		for _, img := range []string{j, d} {
			if !tagged.MatchString(img) || strings.HasSuffix(img, ":latest") {
				t.Errorf("image %q: cần tag cố định, không latest, không bỏ trống. Git phải nói rõ đang chạy bản nào", img)
			}
		}
		if j != d {
			t.Errorf("Job chạy %q còn Deployment chạy %q: migration phải đi cùng bản code", j, d)
		}
	})
	t.Run("để HPA quản số Pod", func(t *testing.T) {
		if v := get(dep, "spec", "replicas"); v != nil {
			t.Errorf("Deployment còn replicas: %s. selfHeal sẽ liên tục đè giá trị của HPA", fmt.Sprint(v))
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
