package exercise

import (
	"os"
	"slices"
	"strconv"
	"strings"
	"testing"
)

type node struct {
	name  string
	args  []string
	block []*node
}

func tokens(s string) []string {
	var out []string
	word := ""
	flush := func() {
		if word != "" {
			out = append(out, word)
			word = ""
		}
	}
	for i := 0; i < len(s); i++ {
		switch c := s[i]; c {
		case '#':
			if word != "" {
				word += string(c)
				continue
			}
			for i < len(s) && s[i] != '\n' {
				i++
			}
		case '"', '\'':
			j := i + 1
			for j < len(s) && s[j] != c {
				j++
			}
			out = append(out, s[i+1:min(j, len(s))])
			i = j
		case '{', '}', ';':
			if c == '{' && strings.HasSuffix(word, "$") {
				word += string(c)
				continue
			}
			flush()
			out = append(out, string(c))
		case ' ', '\t', '\r', '\n':
			flush()
		default:
			word += string(c)
		}
	}
	flush()
	return out
}

func build(t *testing.T, tk []string, i *int, depth int) []*node {
	var out []*node
	var cur []string
	for *i < len(tk) {
		x := tk[*i]
		*i++
		switch x {
		case ";", "{":
			if len(cur) == 0 {
				t.Fatalf("Cú pháp: thấy %q mà phía trước không có lệnh", x)
			}
			n := &node{name: cur[0], args: cur[1:]}
			if x == "{" {
				n.block = build(t, tk, i, depth+1)
			}
			out = append(out, n)
			cur = nil
		case "}":
			if depth == 0 || len(cur) > 0 {
				t.Fatal("Cú pháp: ngoặc đóng thừa hoặc thiếu dấu ;")
			}
			return out
		default:
			cur = append(cur, x)
		}
	}
	if depth > 0 || len(cur) > 0 {
		t.Fatal("Cú pháp: thiếu ngoặc đóng hoặc dấu ;")
	}
	return out
}

func find(ns []*node, name string) []*node {
	var out []*node
	for _, n := range ns {
		if n.name == name {
			out = append(out, n)
		}
	}
	return out
}

func deep(ns []*node, name string) []*node {
	var out []*node
	for _, n := range ns {
		if n.name == name {
			out = append(out, n)
		} else {
			out = append(out, deep(n.block, name)...)
		}
	}
	return out
}

// inherit lấy các lệnh name ở cấp gần nhất có khai báo, như Nginx.
func inherit(name string, levels ...[]*node) []*node {
	for _, l := range levels {
		if f := find(l, name); len(f) > 0 {
			return f
		}
	}
	return nil
}

func listens(s *node, port string) bool {
	for _, l := range find(s.block, "listen") {
		if len(l.args) > 0 && (l.args[0] == port || strings.HasSuffix(l.args[0], ":"+port)) {
			return true
		}
	}
	return false
}

func seconds(v string) int {
	mult := 1
	for suf, m := range map[string]int{"s": 1, "m": 60, "h": 3600, "d": 86400} {
		if strings.HasSuffix(v, suf) && !strings.HasSuffix(v, "ms") {
			v, mult = strings.TrimSuffix(v, suf), m
			break
		}
	}
	n, _ := strconv.Atoi(v)
	return n * mult
}

func TestNginx(t *testing.T) {
	b, err := os.ReadFile("nginx.conf")
	if err != nil {
		t.Fatal(err)
	}
	i := 0
	root := build(t, tokens(string(b)), &i, 0)
	upstreams := map[string]string{}
	for _, u := range deep(root, "upstream") {
		if s := find(u.block, "server"); len(u.args) == 1 && len(s) > 0 && len(s[0].args) > 0 {
			upstreams["http://"+u.args[0]] = "http://" + s[0].args[0]
		}
	}
	var plain, tls *node
	for _, s := range deep(root, "server") {
		if s.block == nil {
			continue
		}
		if listens(s, "80") {
			plain = s
		}
		if listens(s, "443") {
			tls = s
		}
	}

	t.Run("cổng 80 chuyển sang HTTPS", func(t *testing.T) {
		if plain == nil {
			t.Fatal("Thiếu khối server nghe cổng 80")
		}
		rets := find(plain.block, "return")
		for _, l := range find(plain.block, "location") {
			if len(l.args) == 1 && l.args[0] == "/" {
				rets = append(rets, find(l.block, "return")...)
			}
		}
		for _, r := range rets {
			if len(r.args) == 2 && (r.args[0] == "301" || r.args[0] == "308") && strings.HasPrefix(r.args[1], "https://") {
				return
			}
		}
		t.Error("Cổng 80 phải return 301 https://$host$request_uri, đừng phục vụ nội dung qua HTTP")
	})

	if tls == nil {
		t.Run("có khối server HTTPS", func(t *testing.T) { t.Fatal("Thiếu khối server listen 443 ssl") })
		return
	}
	t.Run("443 bật TLS và có chứng chỉ", func(t *testing.T) {
		ssl := false
		for _, l := range find(tls.block, "listen") {
			ssl = ssl || slices.Contains(l.args, "ssl")
		}
		if !ssl || len(find(tls.block, "ssl_certificate")) == 0 || len(find(tls.block, "ssl_certificate_key")) == 0 {
			t.Error("Cần listen 443 ssl, ssl_certificate và ssl_certificate_key")
		}
	})

	loc := func(t *testing.T, paths ...string) *node {
		t.Helper()
		for _, l := range find(tls.block, "location") {
			if len(l.args) > 0 && slices.Contains(paths, l.args[len(l.args)-1]) {
				return l
			}
		}
		t.Fatalf("Thiếu location %s", paths[0])
		return nil
	}
	header := func(l *node, name string) string {
		for _, h := range inherit("proxy_set_header", l.block, tls.block, root) {
			if len(h.args) == 2 && strings.EqualFold(h.args[0], name) {
				return h.args[1]
			}
		}
		return ""
	}
	proxied := func(t *testing.T, l *node, prefix string) {
		t.Helper()
		p := find(l.block, "proxy_pass")
		if len(p) != 1 || len(p[0].args) != 1 {
			t.Fatalf("location %s cần một proxy_pass", prefix)
		}
		url := p[0].args[0]
		rest := strings.TrimPrefix(url, "http://")
		host, path := rest, ""
		if i := strings.Index(rest, "/"); i >= 0 {
			host, path = rest[:i], rest[i:]
		}
		if u, ok := upstreams["http://"+host]; ok {
			host = strings.TrimPrefix(u, "http://")
		}
		if host != "127.0.0.1:8080" && host != "localhost:8080" {
			t.Errorf("proxy_pass %s: app nghe 127.0.0.1:8080", url)
		}
		if path != "" && path != l.args[len(l.args)-1] {
			t.Errorf("proxy_pass %s: phần %q sẽ thay %q trong đường dẫn, app không còn nhận đường dẫn gốc", url, path, prefix)
		}
		if h := header(l, "Host"); h != "$host" && h != "$http_host" {
			t.Errorf("location %s thiếu proxy_set_header Host $host (khối có proxy_set_header riêng không thừa hưởng dòng ngoài)", prefix)
		}
		if h := header(l, "X-Forwarded-For"); h != "$proxy_add_x_forwarded_for" && h != "$remote_addr" {
			t.Errorf("location %s thiếu X-Forwarded-For", prefix)
		}
	}
	t.Run("API đi tới app với đủ header", func(t *testing.T) {
		l := loc(t, "/api/", "/api")
		proxied(t, l, "/api/")
		if h := header(l, "X-Forwarded-Proto"); h != "$scheme" && h != "https" {
			t.Error("Thiếu proxy_set_header X-Forwarded-Proto $scheme: app tưởng khách dùng HTTP")
		}
	})
	t.Run("WebSocket được nâng cấp", func(t *testing.T) {
		l := loc(t, "/ws", "/ws/")
		proxied(t, l, "/ws")
		if header(l, "Upgrade") != "$http_upgrade" {
			t.Error("Thiếu proxy_set_header Upgrade $http_upgrade")
		}
		if c := header(l, "Connection"); !strings.EqualFold(c, "upgrade") && c != "$connection_upgrade" {
			t.Error("Thiếu proxy_set_header Connection \"upgrade\"")
		}
		v := inherit("proxy_http_version", l.block, tls.block, root)
		if len(v) == 0 || len(v[0].args) != 1 || v[0].args[0] != "1.1" {
			t.Error("Thiếu proxy_http_version 1.1: Nginx trước 1.29.7 mặc định 1.0")
		}
		r := inherit("proxy_read_timeout", l.block, tls.block, root)
		if len(r) == 0 || len(r[0].args) != 1 || seconds(r[0].args[0]) <= 60 {
			t.Error("proxy_read_timeout phải lớn hơn 60 giây, không thì kết nối im bị đóng")
		}
	})
	t.Run("file tĩnh và đường dẫn của app một trang", func(t *testing.T) {
		l := loc(t, "/")
		r := inherit("root", l.block, tls.block, root)
		if len(r) == 0 || strings.TrimSuffix(r[0].args[0], "/") != "/var/www/santap" {
			t.Error("location / cần root /var/www/santap")
		}
		tf := inherit("try_files", l.block, tls.block)
		if len(tf) == 0 || len(tf[0].args) < 2 || tf[0].args[len(tf[0].args)-1] != "/index.html" || !slices.Contains(tf[0].args, "$uri") {
			t.Error("Cần try_files $uri ... /index.html để tải lại trang con không bị 404")
		}
	})
}
