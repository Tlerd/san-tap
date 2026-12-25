package exercise

import (
	"os"
	"regexp"
	"strings"
	"testing"
)

type node struct {
	tag    string
	attr   map[string]string
	text   string
	parent *node
	kids   []*node
}

var (
	reTag  = regexp.MustCompile(`(?s)<!--.*?-->|<![^>]*>|</\s*([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s"'=<>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>` + "`" + `]+))?)*)\s*/?>`)
	reAttr = regexp.MustCompile(`([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>` + "`" + `]+)))?`)
	voids  = map[string]bool{"meta": true, "input": true, "br": true, "hr": true, "img": true, "link": true}
)

// parse đọc HTML đủ cho bài này: thẻ, thuộc tính, lồng nhau.
func parse(src string) *node {
	root := &node{attr: map[string]string{}}
	cur, last := root, 0
	for _, m := range reTag.FindAllStringSubmatchIndex(src, -1) {
		cur.text += src[last:m[0]]
		last = m[1]
		switch {
		case m[2] >= 0:
			name := strings.ToLower(src[m[2]:m[3]])
			for n := cur; n.parent != nil; n = n.parent {
				if n.tag == name {
					cur = n.parent
					break
				}
			}
		case m[4] >= 0:
			n := &node{tag: strings.ToLower(src[m[4]:m[5]]), attr: map[string]string{}, parent: cur}
			for _, a := range reAttr.FindAllStringSubmatch(src[m[6]:m[7]], -1) {
				n.attr[strings.ToLower(a[1])] = a[2] + a[3] + a[4]
			}
			cur.kids = append(cur.kids, n)
			if !voids[n.tag] {
				cur = n
			}
		}
	}
	return root
}

func all(n *node, tag string) []*node {
	var out []*node
	for _, k := range n.kids {
		if k.tag == tag {
			out = append(out, k)
		}
		out = append(out, all(k, tag)...)
	}
	return out
}

func inside(n *node, tag string) bool {
	for p := n.parent; p != nil; p = p.parent {
		if p.tag == tag {
			return true
		}
	}
	return false
}

func text(n *node) string {
	s := n.text
	for _, k := range n.kids {
		if k.tag != "select" {
			s += text(k)
		}
	}
	return strings.TrimSpace(s)
}

func TestPage(t *testing.T) {
	b, err := os.ReadFile("booking.html")
	if err != nil {
		t.Fatal(err)
	}
	doc := parse(string(b))
	control := func(name string) *node {
		for _, tag := range []string{"input", "select"} {
			for _, n := range all(doc, tag) {
				if n.attr["name"] == name {
					return n
				}
			}
		}
		return nil
	}

	t.Run("khung trang", func(t *testing.T) {
		h := all(doc, "html")
		if len(h) != 1 || !strings.HasPrefix(strings.ToLower(h[0].attr["lang"]), "vi") {
			t.Error("thẻ html cần lang=\"vi\" để trình đọc màn hình đọc đúng giọng")
		}
		if title := all(doc, "title"); len(title) != 1 || text(title[0]) == "" {
			t.Error("cần một title có chữ trong head")
		}
		ok := false
		for _, m := range all(doc, "meta") {
			if m.attr["name"] == "viewport" && strings.Contains(m.attr["content"], "width=device-width") {
				ok = true
			}
		}
		if !ok {
			t.Error("thiếu meta viewport có width=device-width, điện thoại sẽ thu nhỏ cả trang")
		}
	})
	t.Run("vùng chính và tiêu đề", func(t *testing.T) {
		if len(all(doc, "main")) != 1 {
			t.Error("cần đúng một main")
		}
		if h := all(doc, "h1"); len(h) != 1 || !inside(h[0], "main") || text(h[0]) == "" {
			t.Error("cần đúng một h1 có chữ, nằm trong main. Chữ to trong div không phải tiêu đề")
		}
	})
	t.Run("form gửi đúng chỗ", func(t *testing.T) {
		f := all(doc, "form")
		if len(f) != 1 {
			t.Fatal("cần đúng một form, hiện chưa có gì để trình duyệt gửi")
		}
		if !strings.EqualFold(f[0].attr["method"], "post") {
			t.Error("method phải là post: bỏ trống là get, dữ liệu sẽ nằm trên URL")
		}
		if f[0].attr["action"] != "/bookings" {
			t.Errorf("action phải là /bookings, nhận %q", f[0].attr["action"])
		}
		if !inside(f[0], "main") {
			t.Error("form cần nằm trong main")
		}
	})
	t.Run("mỗi ô có name, nhãn và bắt buộc", func(t *testing.T) {
		for _, name := range []string{"court", "date", "start", "phone"} {
			c := control(name)
			if c == nil {
				t.Errorf("không có ô nào name=%q. Ô thiếu name thì không được gửi", name)
				continue
			}
			if !inside(c, "form") {
				t.Errorf("ô %q nằm ngoài form nên không được gửi", name)
			}
			if _, ok := c.attr["required"]; !ok {
				t.Errorf("ô %q thiếu required", name)
			}
			if _, ok := c.attr["disabled"]; ok {
				t.Errorf("ô %q đang disabled nên không được gửi", name)
			}
			labelled := false
			for _, l := range all(doc, "label") {
				wraps := false
				for p := c.parent; p != nil; p = p.parent {
					wraps = wraps || p == l
				}
				if (wraps || (c.attr["id"] != "" && l.attr["for"] == c.attr["id"])) && text(l) != "" {
					labelled = true
				}
			}
			if !labelled {
				t.Errorf("ô %q chưa có label nối với nó. placeholder không thay được nhãn", name)
			}
		}
	})
	t.Run("đúng loại ô", func(t *testing.T) {
		for name, typ := range map[string]string{"date": "date", "start": "time", "phone": "tel"} {
			if c := control(name); c == nil || !strings.EqualFold(c.attr["type"], typ) {
				t.Errorf("ô %q cần type=%q", name, typ)
			}
		}
		p := control("phone")
		if p == nil || p.attr["pattern"] == "" {
			t.Fatal("ô phone thiếu pattern")
		}
		re, err := regexp.Compile("^(?:" + p.attr["pattern"] + ")$")
		if err != nil || !re.MatchString("0912345678") || re.MatchString("912345678") || re.MatchString("09123456789") || re.MatchString("09123abcde") {
			t.Errorf("pattern %q phải nhận 0912345678 và từ chối số 9 chữ số, 11 chữ số, hoặc có chữ cái", p.attr["pattern"])
		}
	})
	t.Run("chọn sân phải chọn thật", func(t *testing.T) {
		c := control("court")
		if c == nil || c.tag != "select" {
			t.Fatal("ô court cần là select")
		}
		o := all(c, "option")
		if len(o) < 2 {
			t.Fatal("select cần lời mời chọn và ít nhất một sân")
		}
		if v, ok := o[0].attr["value"]; !ok || v != "" {
			t.Error("option đầu cần value=\"\", nếu không required coi như đã chọn sẵn")
		}
	})
	t.Run("nút gửi là nút thật", func(t *testing.T) {
		for _, n := range all(doc, "button") {
			typ := strings.ToLower(n.attr["type"])
			if inside(n, "form") && (typ == "" || typ == "submit") {
				return
			}
		}
		for _, n := range all(doc, "input") {
			if inside(n, "form") && strings.EqualFold(n.attr["type"], "submit") {
				return
			}
		}
		t.Error("cần button (hoặc input type=submit) trong form. div có onclick không nhận Tab, Enter và không gửi form")
	})
}
