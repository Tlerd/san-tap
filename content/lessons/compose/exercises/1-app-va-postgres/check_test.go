package exercise

import (
	"fmt"
	"os"
	"strings"
	"testing"
)

// env đọc environment ở cả hai dạng: map hoặc danh sách "KHÓA=giá trị".
func env(svc any) map[string]string {
	out := map[string]string{}
	for k, v := range obj(svc, "environment") {
		out[k], _ = v.(string)
	}
	for _, v := range list(svc, "environment") {
		s, _ := v.(string)
		k, val, _ := strings.Cut(s, "=")
		out[k] = val
	}
	return out
}

func TestCompose(t *testing.T) {
	b, err := os.ReadFile("compose.yaml")
	if err != nil {
		t.Fatal(err)
	}
	docs, err := parseYAML(string(b))
	if err != nil || len(docs) != 1 {
		t.Fatalf("Không đọc được YAML: %v", err)
	}
	root := docs[0]
	api, db := get(root, "services", "api"), get(root, "services", "db")
	if api == nil || db == nil {
		t.Fatal("Cần hai service tên api và db dưới khóa services.")
	}
	t.Run("api chỉ mở cổng cho máy này", func(t *testing.T) {
		if get(api, "build") == nil {
			t.Error("api cần build: .")
		}
		ports := list(api, "ports")
		if len(ports) == 0 {
			t.Fatal("api chưa có ports, máy bạn không gọi vào được.")
		}
		for _, p := range ports {
			s, _ := p.(string)
			long := str(p, "host_ip") == "127.0.0.1" && str(p, "target") == "8080" && str(p, "published") == "8080"
			if !long && s != "127.0.0.1:8080:8080" {
				t.Errorf("ports của api là %v. Viết \"127.0.0.1:8080:8080\" để không mở ra cả mạng wifi.", p)
			}
		}
	})
	t.Run("api gọi database bằng tên service", func(t *testing.T) {
		url := env(api)["DATABASE_URL"]
		if !strings.Contains(url, "@db:5432/") {
			t.Errorf("DATABASE_URL = %q. Trong container api, localhost là chính nó. Dùng @db:5432.", url)
		}
	})
	t.Run("database không mở ra ngoài và ghim phiên bản", func(t *testing.T) {
		if img := str(db, "image"); !strings.HasPrefix(img, "postgres:18") {
			t.Errorf("image của db là %q. Ghim postgres:18, đừng dùng latest.", img)
		}
		if get(db, "ports") != nil {
			t.Error("db không cần ports: api gọi qua mạng nội bộ. Bỏ đi để database không lộ ra ngoài.")
		}
	})
	t.Run("dữ liệu nằm trong volume có tên", func(t *testing.T) {
		name := ""
		for _, v := range list(db, "volumes") {
			s, _ := v.(string)
			src, dst, _ := strings.Cut(s, ":")
			if str(v, "target") != "" {
				src, dst = str(v, "source"), str(v, "target")
			}
			if strings.TrimSuffix(dst, "/") == "/var/lib/postgresql" {
				name = src
			}
		}
		if name == "" || strings.ContainsAny(name, "./\\") {
			t.Fatal("db cần volume có tên gắn vào /var/lib/postgresql (đường dẫn của Postgres 18). Không có nó, down là mất booking.")
		}
		if _, ok := obj(root, "volumes")[name]; !ok {
			t.Errorf("Volume %q chưa được khai báo ở khóa volumes cấp ngoài cùng.", name)
		}
	})
	t.Run("chờ database sẵn sàng", func(t *testing.T) {
		test := fmt.Sprint(get(db, "healthcheck", "test"))
		if !strings.Contains(test, "pg_isready") {
			t.Error("db cần healthcheck chạy pg_isready.")
		}
		if l := list(db, "healthcheck", "test"); len(l) > 0 && l[0] != "CMD" && l[0] != "CMD-SHELL" {
			t.Error("Dạng mảng của test phải bắt đầu bằng CMD hoặc CMD-SHELL.")
		}
		if str(api, "depends_on", "db", "condition") != "service_healthy" {
			t.Error("api cần depends_on dạng map: db: {condition: service_healthy}. Dạng danh sách chỉ đợi container bắt đầu.")
		}
	})
	t.Run("không viết mật khẩu trong file", func(t *testing.T) {
		pw := env(db)["POSTGRES_PASSWORD"]
		if !strings.HasPrefix(pw, "${DB_PASSWORD") {
			t.Errorf("POSTGRES_PASSWORD = %q. Lấy từ biến: ${DB_PASSWORD}.", pw)
		}
		if url := env(api)["DATABASE_URL"]; !strings.Contains(url, ":${DB_PASSWORD") {
			t.Error("DATABASE_URL còn mật khẩu viết thẳng. Dùng ${DB_PASSWORD}.")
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
