package exercise

import "testing"

var allowed = []string{"santap.vn"}

func check(t *testing.T, in, want string) {
	t.Helper()
	if got := Clean(in, allowed); got != want {
		t.Errorf("Clean(%q) = %q, muốn %q", in, got, want)
	}
}

func TestClean(t *testing.T) {
	t.Run("giữ chữ thường và link của mình", func(t *testing.T) {
		check(t, "Xem [đơn của bạn](https://santap.vn/don/12).", "Xem [đơn của bạn](https://santap.vn/don/12).")
		check(t, "[a](https://SanTap.VN/x)", "[a](https://SanTap.VN/x)")
	})
	t.Run("ảnh luôn bị bỏ", func(t *testing.T) {
		check(t, "Đây ![sơ đồ](https://example.com/p.png?d=abc) nhé", "Đây sơ đồ nhé")
		check(t, "![x](https://santap.vn/a.png)", "x")
		check(t, "[![x](https://example.com/a.png)](https://example.com)", "x")
	})
	t.Run("tên miền giả dạng", func(t *testing.T) {
		for _, u := range []string{"https://santap.vn.example.com/", "https://xsantap.vn/", "https://example.com/?q=santap.vn", "https://santap.vn@example.com/"} {
			check(t, "[bấm]("+u+")", "bấm")
		}
	})
	t.Run("chỉ nhận https", func(t *testing.T) {
		for _, u := range []string{"http://santap.vn/", "//santap.vn/", "javascript:void(santap.vn)"} {
			got := Clean("[bấm]("+u+")", allowed)
			if got != "bấm" && got != "bấm)" {
				t.Errorf("%s phải bị bỏ, nhận %q", u, got)
			}
		}
	})
	t.Run("không để lọt HTML thô", func(t *testing.T) {
		check(t, `<img src="https://example.com/p">`, `&lt;img src="https://example.com/p">`)
	})
}
