package exercise

import (
	"fmt"
	"net/netip"
	"os"
	"strings"
	"testing"
)

type end struct {
	name, ns, ip string // ns rỗng: ngoài cụm
	labels       map[string]string
}

var nsLabels = map[string]map[string]string{
	"booking":     {"kubernetes.io/metadata.name": "booking"},
	"kube-system": {"kubernetes.io/metadata.name": "kube-system"},
	"khac":        {"kubernetes.io/metadata.name": "khac"},
}

func pod(name, ns, ip, k, v string) end { return end{name, ns, ip, map[string]string{k: v}} }

var (
	web      = pod("web", "booking", "10.8.1.1", "app", "web")
	api      = pod("api", "booking", "10.8.1.2", "app", "api")
	db       = pod("db", "booking", "10.8.1.3", "app", "db")
	report   = pod("report", "booking", "10.8.1.4", "app", "report")
	dns      = pod("dns", "kube-system", "10.8.0.10", "k8s-app", "kube-dns")
	kubeKhac = pod("kube-proxy", "kube-system", "10.8.0.11", "k8s-app", "kube-proxy")
	fakeAPI  = pod("web giả ở namespace khác", "khac", "10.8.9.1", "app", "web")
	fakeDNS  = pod("Pod giả nhãn DNS ở namespace khác", "khac", "10.8.9.2", "k8s-app", "kube-dns")
	meta     = end{name: "169.254.169.254", ip: "169.254.169.254"}
	internet = end{name: "internet", ip: "203.0.113.9"}
)

func matches(sel any, labels map[string]string) bool {
	m, _ := sel.(map[string]any)
	if m["matchExpressions"] != nil {
		return false
	}
	for k, v := range obj(m, "matchLabels") {
		if labels[k] != fmt.Sprint(v) {
			return false
		}
	}
	return true
}

func inBlock(block any, ip string) bool {
	a := netip.MustParseAddr(ip)
	p, err := netip.ParsePrefix(str(block, "cidr"))
	if err != nil || !p.Contains(a) {
		return false
	}
	for _, x := range list(block, "except") {
		if ex, err := netip.ParsePrefix(fmt.Sprint(x)); err == nil && ex.Contains(a) {
			return false
		}
	}
	return true
}

func peerOK(rule any, key, policyNS string, other end) bool {
	peers := list(rule, key)
	if len(peers) == 0 {
		return true
	}
	for _, p := range peers {
		m, _ := p.(map[string]any)
		if b, ok := m["ipBlock"]; ok {
			if inBlock(b, other.ip) {
				return true
			}
			continue
		}
		ns, hasNS := m["namespaceSelector"]
		ps, hasPod := m["podSelector"]
		if other.ns == "" || (!hasNS && !hasPod) {
			continue
		}
		if hasNS && !matches(ns, nsLabels[other.ns]) {
			continue
		}
		if !hasNS && other.ns != policyNS {
			continue
		}
		if hasPod && !matches(ps, other.labels) {
			continue
		}
		return true
	}
	return false
}

func portOK(rule any, proto string, port int) bool {
	ps := list(rule, "ports")
	if len(ps) == 0 {
		return true
	}
	for _, p := range ps {
		pr := str(p, "protocol")
		if pr == "" {
			pr = "TCP"
		}
		n := str(p, "port")
		if pr == proto && (n == "" || n == fmt.Sprint(port)) {
			return true
		}
	}
	return false
}

// side: chiều "Ingress" hoặc "Egress" của Pod self có cho phép nói chuyện với other không.
func side(pols []any, dir string, self, other end, proto string, port int) bool {
	rules, peers := "ingress", "from"
	if dir == "Egress" {
		rules, peers = "egress", "to"
	}
	isolated := false
	for _, p := range pols {
		ns := str(p, "metadata", "namespace")
		spec := get(p, "spec")
		if ns != self.ns || !matches(get(spec, "podSelector"), self.labels) {
			continue
		}
		types := fmt.Sprint(get(spec, "policyTypes"))
		if get(spec, "policyTypes") == nil {
			types = "Ingress"
			if get(spec, "egress") != nil {
				types += " Egress"
			}
		}
		if !strings.Contains(types, dir) {
			continue
		}
		isolated = true
		for _, r := range list(spec, rules) {
			if peerOK(r, peers, ns, other) && portOK(r, proto, port) {
				return true
			}
		}
	}
	return !isolated
}

type conn struct {
	from, to end
	proto    string
	port     int
}

func (c conn) String() string {
	return fmt.Sprintf("%s -> %s %s/%d", c.from.name, c.to.name, c.proto, c.port)
}

func TestPolicy(t *testing.T) {
	b, err := os.ReadFile("policy.yaml")
	if err != nil {
		t.Fatal(err)
	}
	docs, err := parseYAML(string(b))
	if err != nil {
		t.Fatalf("Không đọc được YAML: %v", err)
	}
	for _, d := range docs {
		if str(d, "kind") != "NetworkPolicy" || str(d, "metadata", "namespace") != "booking" {
			t.Fatal("Mỗi tài liệu phải là NetworkPolicy có metadata.namespace: booking.")
		}
		if strings.Contains(fmt.Sprint(d), "matchExpressions") {
			t.Fatal("Bài này chỉ đọc matchLabels.")
		}
	}
	open := func(c conn) bool {
		ok := true
		if c.from.ns == "booking" {
			ok = side(docs, "Egress", c.from, c.to, c.proto, c.port)
		}
		if c.to.ns == "booking" {
			ok = ok && side(docs, "Ingress", c.to, c.from, c.proto, c.port)
		}
		return ok
	}
	want := func(t *testing.T, allowed bool, why string, cs ...conn) {
		t.Helper()
		for _, c := range cs {
			if open(c) != allowed {
				verb := "phải được phép"
				if !allowed {
					verb = "phải bị chặn"
				}
				t.Errorf("%s %s. %s", c, verb, why)
			}
		}
	}
	t.Run("các đường cần thiết vẫn chạy", func(t *testing.T) {
		want(t, true, "Kiểm cả egress bên gọi và ingress bên nhận.",
			conn{web, api, "TCP", 8080}, conn{api, db, "TCP", 5432})
	})
	t.Run("DNS phân giải được", func(t *testing.T) {
		for _, p := range []end{web, api, db, report} {
			want(t, true, "Không có DNS thì tên service không phân giải được.", conn{p, dns, "UDP", 53}, conn{p, dns, "TCP", 53})
		}
		want(t, false, "Hai phần tử trong to là HOẶC: bạn đang mở cả namespace hoặc cả nhãn. Gộp thành một phần tử.",
			conn{api, kubeKhac, "TCP", 53}, conn{api, fakeDNS, "UDP", 53})
	})
	t.Run("không đi tắt tới database", func(t *testing.T) {
		want(t, false, "Chỉ api được gọi db, và chỉ cổng 5432.",
			conn{web, db, "TCP", 5432}, conn{report, db, "TCP", 5432}, conn{api, db, "TCP", 22}, conn{db, api, "TCP", 8080})
	})
	t.Run("api chỉ nhận từ web của namespace này", func(t *testing.T) {
		want(t, false, "Ingress của api đang rộng hơn cần.",
			conn{report, api, "TCP", 8080}, conn{fakeAPI, api, "TCP", 8080}, conn{web, api, "TCP", 6060}, conn{internet, api, "TCP", 8080})
	})
	t.Run("không ra internet hay metadata", func(t *testing.T) {
		for _, p := range []end{web, api, db, report} {
			want(t, false, "Không luật egress nào được mở ra ngoài.", conn{p, meta, "TCP", 80}, conn{p, internet, "TCP", 443})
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
