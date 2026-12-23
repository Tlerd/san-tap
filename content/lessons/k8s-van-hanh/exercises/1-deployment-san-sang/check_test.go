package exercise

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"testing"
)

func num(v any, path ...string) int {
	n, _ := strconv.Atoi(str(v, path...))
	return n
}

// mib đổi "256Mi" hoặc "1Gi" thành MiB, -1 nếu sai đơn vị.
func mib(s string) int {
	for suffix, mul := range map[string]int{"Mi": 1, "Gi": 1024} {
		if v, ok := strings.CutSuffix(s, suffix); ok {
			if n, err := strconv.Atoi(v); err == nil {
				return n * mul
			}
		}
	}
	return -1
}

func TestDeployment(t *testing.T) {
	b, err := os.ReadFile("deployment.yaml")
	if err != nil {
		t.Fatal(err)
	}
	docs, err := parseYAML(string(b))
	if err != nil || len(docs) != 1 {
		t.Fatalf("Không đọc được YAML: %v", err)
	}
	d := docs[0]
	pod := get(d, "spec", "template", "spec")
	cs := list(pod, "containers")
	if str(d, "kind") != "Deployment" || len(cs) == 0 {
		t.Fatal("Cần một Deployment có container.")
	}
	c := cs[0]
	probe := func(name string) (path string) {
		if get(c, name) != nil && str(c, name, "httpGet", "port") != "3000" {
			t.Errorf("%s phải gọi httpGet cổng 3000.", name)
		}
		return str(c, name, "httpGet", "path")
	}
	t.Run("nhiều bản và không thiếu Pod khi deploy", func(t *testing.T) {
		if num(d, "spec", "replicas") < 2 {
			t.Error("replicas cần ít nhất 2: một bản thì node hỏng là mất dịch vụ.")
		}
		ru := get(d, "spec", "strategy", "rollingUpdate")
		if str(ru, "maxUnavailable") != "0" {
			t.Error("Đặt maxUnavailable: 0. Mặc định 25% cho phép tắt Pod cũ trước khi Pod mới sẵn sàng.")
		}
		if s := str(ru, "maxSurge"); s == "0" || s == "0%" {
			t.Error("maxSurge và maxUnavailable không được cùng bằng 0.")
		}
	})
	t.Run("readiness và liveness hỏi hai câu khác nhau", func(t *testing.T) {
		if p := probe("readinessProbe"); p != "/readyz" {
			t.Errorf("readinessProbe gọi %q. Thiếu nó thì Pod nhận request trước khi nối được database.", p)
		}
		if p := probe("livenessProbe"); p != "/livez" {
			t.Errorf("livenessProbe gọi %q. Nếu nó phụ thuộc database, database chậm sẽ làm mọi Pod bị khởi động lại. Dùng /livez.", p)
		}
	})
	t.Run("khởi động chậm không bị giết", func(t *testing.T) {
		budget := 0
		if get(c, "startupProbe") != nil {
			probe("startupProbe")
			period, fails := num(c, "startupProbe", "periodSeconds"), num(c, "startupProbe", "failureThreshold")
			if period == 0 {
				period = 10
			}
			if fails == 0 {
				fails = 3
			}
			budget = num(c, "startupProbe", "initialDelaySeconds") + period*fails
		} else {
			budget = num(c, "livenessProbe", "initialDelaySeconds")
		}
		if budget < 30 {
			t.Errorf("App cần tới 30 giây để khởi động, hiện chỉ cho khoảng %d giây. Thêm startupProbe.", budget)
		}
	})
	t.Run("đủ thời gian để tắt êm", func(t *testing.T) {
		if g := num(pod, "terminationGracePeriodSeconds"); g <= 40 {
			t.Errorf("terminationGracePeriodSeconds = %d (không ghi là 30). App cần 40 giây để làm nốt, cộng chút dư, nên đặt trên 40.", g)
		}
	})
	t.Run("requests và limits hợp lý", func(t *testing.T) {
		req, lim := str(c, "resources", "requests", "memory"), str(c, "resources", "limits", "memory")
		if str(c, "resources", "requests", "cpu") == "" {
			t.Error("Thiếu requests.cpu. Scheduler và HPA cần nó.")
		}
		if mib(req) < 200 {
			t.Errorf("requests.memory = %q. App dùng khoảng 200 MiB, viết ví dụ 256Mi.", req)
		}
		if mib(lim) < 0 {
			t.Errorf("limits.memory = %q sai đơn vị. RAM viết Mi hoặc Gi; 'm' nghĩa là phần nghìn byte và container không chạy nổi.", lim)
		} else if mib(lim) < mib(req) {
			t.Errorf("limits.memory (%s) không được nhỏ hơn requests.memory (%s).", lim, req)
		}
	})
	t.Run("mật khẩu lấy từ Secret", func(t *testing.T) {
		for _, e := range list(c, "env") {
			if str(e, "name") != "DATABASE_URL" {
				continue
			}
			if str(e, "valueFrom", "secretKeyRef", "name") != "booking-db" || str(e, "valueFrom", "secretKeyRef", "key") != "url" {
				t.Error("DATABASE_URL lấy bằng valueFrom.secretKeyRef, name booking-db, key url.")
			}
			if get(e, "value") != nil {
				t.Error("Đừng để giá trị viết thẳng trong manifest, nó sẽ nằm trong git.")
			}
			return
		}
		t.Error(fmt.Sprint("Thiếu biến môi trường DATABASE_URL."))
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
