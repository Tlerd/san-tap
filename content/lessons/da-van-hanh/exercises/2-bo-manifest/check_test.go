package exercise

import (
	"fmt"
	"os"
	"regexp"
	"strconv"
	"strings"
	"testing"
)

func num(v any, def int) int {
	s, ok := v.(string)
	if !ok {
		return def
	}
	n, err := strconv.Atoi(s)
	if err != nil {
		return def
	}
	return n
}

func TestRelease(t *testing.T) {
	b, err := os.ReadFile("release.yaml")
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
	dep, svc, pdb := kind["Deployment"], kind["Service"], kind["PodDisruptionBudget"]
	if dep == nil || svc == nil || pdb == nil {
		t.Fatal("Cần đủ Deployment, Service và PodDisruptionBudget.")
	}
	pod := get(dep, "spec", "template", "spec")
	if len(list(pod, "containers")) == 0 {
		t.Fatal("Deployment thiếu containers")
	}
	c := list(pod, "containers")[0]
	labels := obj(dep, "spec", "template", "metadata", "labels")
	matches := func(sel map[string]any) bool {
		for k, v := range sel {
			if labels[k] != v {
				return false
			}
		}
		return len(sel) > 0
	}
	replicas := num(get(dep, "spec", "replicas"), 1)

	t.Run("số bản, chiến lược và image", func(t *testing.T) {
		if replicas < 3 {
			t.Errorf("replicas = %d, cần ít nhất 3", replicas)
		}
		if str(dep, "spec", "strategy", "rollingUpdate", "maxUnavailable") != "0" {
			t.Error("thiếu maxUnavailable: 0, mặc định 25% cho phép thiếu Pod khi deploy")
		}
		img := str(c, "image")
		if !regexp.MustCompile(`:[\w][\w.-]*$`).MatchString(img) || strings.HasSuffix(img, ":latest") {
			t.Errorf("image %q cần tag cố định để biết đang chạy bản nào và quay lại được", img)
		}
		if num(get(pod, "terminationGracePeriodSeconds"), 30) < 30 {
			t.Error("terminationGracePeriodSeconds cần từ 30")
		}
	})
	t.Run("ba probe đúng việc", func(t *testing.T) {
		for _, p := range []string{"startupProbe", "readinessProbe", "livenessProbe"} {
			if str(c, p, "httpGet", "path") == "" {
				t.Errorf("thiếu %s dạng httpGet", p)
			}
		}
		if str(c, "livenessProbe", "httpGet", "path") == "/readyz" {
			t.Error("liveness đang gọi /readyz: database chập chờn sẽ khởi động lại mọi Pod")
		}
		if str(c, "readinessProbe", "httpGet", "path") != "/readyz" {
			t.Error("readiness cần gọi /readyz")
		}
		if num(get(c, "startupProbe", "periodSeconds"), 10)*num(get(c, "startupProbe", "failureThreshold"), 3) < 30 {
			t.Error("startupProbe cho chưa tới 30 giây (periodSeconds × failureThreshold), app sẽ bị khởi động lại khi đang lên")
		}
	})
	t.Run("tài nguyên và rải node", func(t *testing.T) {
		for _, k := range [][]string{{"requests", "cpu"}, {"requests", "memory"}, {"limits", "memory"}} {
			if str(c, "resources", k[0], k[1]) == "" {
				t.Errorf("thiếu resources.%s.%s", k[0], k[1])
			}
		}
		ok := false
		for _, s := range list(pod, "topologySpreadConstraints") {
			if str(s, "topologyKey") == "kubernetes.io/hostname" && matches(obj(s, "labelSelector", "matchLabels")) {
				ok = true
			}
		}
		if !ok {
			t.Error("thiếu topologySpreadConstraints theo kubernetes.io/hostname với labelSelector khớp Pod")
		}
	})
	t.Run("Service tới đúng Pod và cổng", func(t *testing.T) {
		if !matches(obj(svc, "spec", "selector")) {
			t.Errorf("selector %v không khớp nhãn Pod %v: Service sẽ không có Pod nào", obj(svc, "spec", "selector"), labels)
		}
		ports := list(svc, "spec", "ports")
		if len(ports) == 0 {
			t.Fatal("Service thiếu ports")
		}
		target := str(ports[0], "targetPort")
		if target == "" {
			target = str(ports[0], "port")
		}
		found := false
		for _, p := range list(c, "ports") {
			if str(p, "containerPort") == "8080" && (target == "8080" || target == str(p, "name")) {
				found = true
			}
		}
		if !found {
			t.Errorf("targetPort %q không trỏ tới containerPort 8080", target)
		}
	})
	t.Run("PDB bảo vệ mà không khóa bảo trì", func(t *testing.T) {
		if !matches(obj(pdb, "spec", "selector", "matchLabels")) {
			t.Error("selector của PDB không khớp nhãn Pod")
		}
		lo, hi := str(pdb, "spec", "minAvailable"), str(pdb, "spec", "maxUnavailable")
		pct := func(s string) int {
			if p, ok := strings.CutSuffix(s, "%"); ok {
				n, _ := strconv.Atoi(p)
				return (n*replicas + 99) / 100
			}
			n, _ := strconv.Atoi(s)
			return n
		}
		switch {
		case (lo == "") == (hi == ""):
			t.Error("PDB cần đúng một trong minAvailable hoặc maxUnavailable")
		case lo != "" && (pct(lo) >= replicas || pct(lo) < 1):
			t.Errorf("minAvailable %s với %s bản: phải giữ ít nhất 1 và vẫn cho đuổi ít nhất 1", lo, fmt.Sprint(replicas))
		case hi != "" && (pct(hi) < 1 || pct(hi) >= replicas):
			t.Errorf("maxUnavailable %s: phải cho đuổi ít nhất 1 và không phải tất cả", hi)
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
