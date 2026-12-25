package exercise

import (
	"os"
	"regexp"
	"strconv"
	"strings"
	"testing"
)

type rule struct{ at, sel, prop, val string }

// parse đọc CSS thành từng khai báo, kể cả trong @container và luật lồng nhau.
func parse(css, sel, at string, out *[]rule) {
	start, depth := 0, 0
	for i := 0; i < len(css); i++ {
		switch css[i] {
		case '(':
			depth++
		case ')':
			depth--
		case ';':
			if depth == 0 {
				declare(css[start:i], sel, at, out)
				start = i + 1
			}
		case '{':
			head := strings.TrimSpace(css[start:i])
			level, j := 1, i+1
			for ; j < len(css) && level > 0; j++ {
				switch css[j] {
				case '{':
					level++
				case '}':
					level--
				}
			}
			end := j
			if level == 0 {
				end = j - 1
			}
			body := css[i+1 : end]
			switch {
			case strings.HasPrefix(head, "@"):
				parse(body, sel, strings.TrimSpace(at+" "+strings.ToLower(head)), out)
			case sel == "":
				parse(body, head, at, out)
			case strings.Contains(head, "&"):
				parse(body, strings.ReplaceAll(head, "&", sel), at, out)
			default:
				parse(body, sel+" "+head, at, out)
			}
			i, start = j-1, j
		}
	}
	if start < len(css) {
		declare(css[start:], sel, at, out)
	}
}

func declare(s, sel, at string, out *[]rule) {
	p, v, ok := strings.Cut(s, ":")
	if !ok || sel == "" {
		return
	}
	v = strings.ToLower(strings.TrimSpace(strings.ReplaceAll(v, "!important", "")))
	p = strings.TrimSpace(p)
	if !strings.HasPrefix(p, "--") {
		p = strings.ToLower(p)
	}
	*out = append(*out, rule{at, sel, p, strings.Join(strings.Fields(v), " ")})
}

func load(t *testing.T) []rule {
	b, err := os.ReadFile("board.css")
	if err != nil {
		t.Fatal(err)
	}
	css := regexp.MustCompile(`(?s)/\*.*?\*/`).ReplaceAllString(string(b), "")
	var out []rule
	parse(css, "", "", &out)
	return out
}

// targets: luật nhắm vào chính phần tử có class này (phần cuối của selector).
func targets(sel, class string) bool {
	re := regexp.MustCompile(`\.` + class + `([^-\w\s>+~][^\s>+~]*)?$`)
	for _, s := range strings.Split(sel, ",") {
		if re.MatchString(strings.TrimSpace(s)) {
			return true
		}
	}
	return false
}

func props(rs []rule, class string) map[string]string {
	m := map[string]string{}
	for _, r := range rs {
		if r.at == "" && targets(r.sel, class) {
			m[r.prop] = r.val
		}
	}
	return m
}

func TestBoxSizing(t *testing.T) {
	for _, r := range load(t) {
		if r.prop == "box-sizing" && r.val == "border-box" && strings.Contains(r.sel, "*") {
			return
		}
	}
	t.Error("muốn một luật cho mọi hộp (selector *) đặt box-sizing: border-box")
}

func TestLuoiTuDoiSoCot(t *testing.T) {
	p := props(load(t), "board")
	cols := p["grid-template-columns"]
	if !strings.Contains(p["display"], "grid") {
		t.Errorf(".board cần display: grid, nhận %q", p["display"])
	}
	if !regexp.MustCompile(`repeat\(\s*auto-(fit|fill)\s*,\s*minmax\(`).MatchString(cols) {
		t.Fatalf(".board cần repeat(auto-fit, minmax(...)), nhận %q", cols)
	}
	min := cols[strings.Index(cols, "minmax(")+len("minmax("):]
	if strings.HasPrefix(min, "min(") {
		return
	}
	m := regexp.MustCompile(`^([\d.]+)(px|rem|em|ch)`).FindStringSubmatch(min)
	if m == nil {
		return
	}
	n, _ := strconv.ParseFloat(m[1], 64)
	if m[2] == "rem" || m[2] == "em" {
		n *= 16
	}
	if m[2] == "ch" {
		n *= 8
	}
	if n > 300 {
		t.Errorf("cột tối thiểu %s rộng hơn màn hình hẹp, hãy để không quá 300px hoặc dùng min(100%%, ...)", m[0])
	}
}

func TestTenSanCoDuoc(t *testing.T) {
	rs := load(t)
	if p := props(rs, "card"); !strings.Contains(p["display"], "flex") {
		t.Errorf(".card cần display: flex, nhận %q", p["display"])
	}
	p := props(rs, "card-name")
	wraps := p["overflow-wrap"] == "anywhere" || p["word-break"] == "break-word" || p["word-break"] == "break-all"
	clips := p["overflow"] == "hidden" || p["overflow"] == "clip" || p["overflow-x"] == "hidden" || p["overflow-x"] == "clip"
	shrinks := p["min-width"] == "0" || p["min-width"] == "0px" || clips || p["overflow-wrap"] == "anywhere" || p["word-break"] == "break-word" || p["word-break"] == "break-all"
	if !shrinks {
		t.Error(".card-name chưa co được dưới từ dài nhất: xem min-width mặc định của flex item")
	}
	if !wraps && !(p["overflow-wrap"] == "break-word") && !(clips && p["text-overflow"] == "ellipsis") {
		t.Error(".card-name co được nhưng chữ dài chưa ngắt dòng hay cắt ba chấm, nó sẽ tràn đè lên giá")
	}
}

func TestGiaKhongBiBop(t *testing.T) {
	p := props(load(t), "price")
	f := p["flex"]
	if p["flex-shrink"] == "0" || f == "none" || regexp.MustCompile(`^\d+ 0( |$)`).MatchString(f) {
		return
	}
	t.Errorf(".price phải không co lại (flex: none hoặc flex-shrink: 0), nhận flex=%q", f)
}

func TestContainerQuery(t *testing.T) {
	rs := load(t)
	p := props(rs, "slot")
	if !strings.Contains(p["container-type"], "size") && !strings.Contains(p["container"], "size") {
		t.Error(".slot cần container-type: inline-size để thẻ hỏi được bề rộng của ô")
	}
	for _, r := range rs {
		if strings.Contains(r.at, "@container") && targets(r.sel, "card") && (r.prop == "flex-direction" || r.prop == "flex-wrap" || r.prop == "flex-flow") {
			return
		}
	}
	t.Error("muốn một @container đổi flex-direction hoặc flex-wrap của .card (media query hỏi cửa sổ, không hỏi ô)")
}

func TestBienVaKhongRongCoDinh(t *testing.T) {
	rs := load(t)
	declared := map[string]bool{}
	for _, r := range rs {
		if strings.HasPrefix(r.prop, "--") && strings.Contains(r.sel, ":root") {
			declared[r.prop] = true
		}
	}
	used := false
	for _, r := range rs {
		for name := range declared {
			used = used || strings.Contains(r.val, "var("+strings.ToLower(name))
		}
		if (r.prop == "width" || r.prop == "min-width") && strings.HasSuffix(r.val, "px") {
			if n, err := strconv.ParseFloat(strings.TrimSuffix(r.val, "px"), 64); err == nil && n > 320 {
				t.Errorf("%s { %s: %s } rộng cố định hơn màn hình 320px", r.sel, r.prop, r.val)
			}
		}
	}
	if !used {
		t.Error("muốn ít nhất một biến khai ở :root và được dùng bằng var()")
	}
}
