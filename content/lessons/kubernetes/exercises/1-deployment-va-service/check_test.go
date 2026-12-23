package exercise

import (
	"fmt"
	"os"
	"strings"
	"testing"
)

func kind(docs []any, k string) any {
	for _, d := range docs {
		if str(d, "kind") == k {
			return d
		}
	}
	return nil
}

func covers(labels, selector map[string]any) bool {
	for k, v := range selector {
		if labels[k] != v {
			return false
		}
	}
	return len(selector) > 0
}

func TestManifest(t *testing.T) {
	b, err := os.ReadFile("booking.yaml")
	if err != nil {
		t.Fatal(err)
	}
	docs, err := parseYAML(string(b))
	if err != nil {
		t.Fatalf("Không đọc được YAML: %v", err)
	}
	dep, svc := kind(docs, "Deployment"), kind(docs, "Service")
	if dep == nil || svc == nil {
		t.Fatal("Cần một Deployment và một Service, ngăn nhau bằng ---.")
	}
	labels := obj(dep, "spec", "template", "metadata", "labels")
	containers := list(dep, "spec", "template", "spec", "containers")
	if len(containers) == 0 {
		t.Fatal("Mẫu Pod chưa có containers.")
	}
	c := containers[0]
	t.Run("đúng apiVersion, tên và số bản", func(t *testing.T) {
		if str(dep, "apiVersion") != "apps/v1" || str(svc, "apiVersion") != "v1" {
			t.Error("Deployment dùng apps/v1, Service dùng v1.")
		}
		if str(dep, "metadata", "name") != "booking" || str(svc, "metadata", "name") != "booking" {
			t.Error("Cả hai tên là booking. Tên Service chính là tên DNS.")
		}
		if str(dep, "spec", "replicas") != "3" {
			t.Errorf("replicas = %q, muốn 3.", str(dep, "spec", "replicas"))
		}
	})
	t.Run("selector của Deployment khớp label Pod", func(t *testing.T) {
		if !covers(labels, obj(dep, "spec", "selector", "matchLabels")) {
			t.Errorf("matchLabels %v không khớp label của mẫu Pod %v. API server sẽ từ chối Deployment này.", get(dep, "spec", "selector", "matchLabels"), labels)
		}
	})
	t.Run("Service chọn được Pod", func(t *testing.T) {
		if !covers(labels, obj(svc, "spec", "selector")) {
			t.Errorf("selector của Service %v không khớp label Pod %v. EndpointSlice sẽ trống và mọi request thất bại mà không có lỗi nào khi apply.", get(svc, "spec", "selector"), labels)
		}
	})
	t.Run("image ghim phiên bản", func(t *testing.T) {
		img := str(c, "image")
		tag, ok := strings.CutPrefix(img, "registry.example.com/booking-api:")
		if !ok || tag == "" || tag == "latest" {
			t.Errorf("image = %q. Ghim phiên bản, ví dụ :1.4.0, để biết đang chạy bản nào và rollback được.", img)
		}
	})
	t.Run("cổng đi đúng đường", func(t *testing.T) {
		ports := list(svc, "spec", "ports")
		if len(ports) != 1 {
			t.Fatal("Service cần đúng một mục trong ports.")
		}
		if p := str(ports[0], "port"); p != "80" {
			t.Errorf("port = %q. Đây là cổng người gọi dùng: http://booking nghĩa là 80.", p)
		}
		target := str(ports[0], "targetPort")
		named := false
		for _, cp := range list(c, "ports") {
			if str(cp, "containerPort") == "3000" && str(cp, "name") != "" && str(cp, "name") == target {
				named = true
			}
		}
		if target != "3000" && !named {
			t.Errorf("targetPort = %q. Phải là cổng app nghe trong Pod: 3000.", target)
		}
		if !strings.Contains(fmt.Sprint(get(c, "ports")), "3000") {
			t.Error("Ghi containerPort: 3000 để người đọc biết app nghe cổng nào.")
		}
		if ty := str(svc, "spec", "type"); ty != "" && ty != "ClusterIP" {
			t.Errorf("type = %s mở Service ra ngoài. Đề chỉ cần gọi trong cluster.", ty)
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
