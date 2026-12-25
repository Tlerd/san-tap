package exercise

import (
	"fmt"
	"strings"
	"testing"
)

const (
	tid = "4bf92f3577b34da6a3ce929d0e0e4736"
	pid = "00f067aa0ba902b7"
	in  = "00-" + tid + "-" + pid + "-01"
)

func ids() func(int) string {
	n := 0
	return func(size int) string {
		n++
		return fmt.Sprintf("%0*x", size*2, n)
	}
}

func TestTrace(t *testing.T) {
	t.Run("đọc header hợp lệ", func(t *testing.T) {
		s, ok := Parse(in)
		if !ok || s.TraceID != tid || s.SpanID != pid || !s.Sampled {
			t.Errorf("muốn trace id, span id của phía gọi và Sampled, nhận %+v %v", s, ok)
		}
		if s, ok := Parse("00-" + tid + "-" + pid + "-02"); !ok || s.Sampled {
			t.Error("cờ 02 có bit thấp nhất bằng 0: hợp lệ nhưng không lấy mẫu")
		}
	})
	t.Run("từ chối header hỏng", func(t *testing.T) {
		bad := []string{
			"", "abc", in + "-x", "ff-" + tid + "-" + pid + "-01",
			"00-" + strings.Repeat("0", 32) + "-" + pid + "-01",
			"00-" + tid + "-" + strings.Repeat("0", 16) + "-01",
			"00-" + strings.ToUpper(tid) + "-" + pid + "-01",
			"00-" + tid[1:] + "-" + pid + "-01",
			"00-" + tid + "-" + pid[:15] + "g-01",
		}
		for _, h := range bad {
			if _, ok := Parse(h); ok {
				t.Errorf("%q không hợp lệ nhưng Parse nhận", h)
			}
		}
	})
	t.Run("giữ trace, đổi span", func(t *testing.T) {
		s := Start(in, ids())
		if s.TraceID != tid || s.ParentID != pid || s.SpanID == pid || len(s.SpanID) != 16 {
			t.Errorf("muốn giữ trace id, ParentID là phía gọi, SpanID mới 16 ký tự: %+v", s)
		}
		if got, want := Header(s), "00-"+tid+"-"+s.SpanID+"-01"; got != want {
			t.Errorf("header gửi đi phải mang span id của mình: muốn %s, nhận %s", want, got)
		}
		s = Start("00-"+tid+"-"+pid+"-00", ids())
		if s.Sampled || !strings.HasSuffix(Header(s), "-00") {
			t.Error("phía gọi không lấy mẫu thì giữ nguyên quyết định đó")
		}
	})
	t.Run("header hỏng mở trace mới, không làm hỏng request", func(t *testing.T) {
		gen := ids()
		a, b := Start("rác", gen), Start("", gen)
		if len(a.TraceID) != 32 || len(a.SpanID) != 16 || a.ParentID != "" || !a.Sampled || a.TraceID == b.TraceID {
			t.Errorf("muốn trace mới khác nhau, không có ParentID: %+v %+v", a, b)
		}
		if _, ok := Parse(Header(a)); !ok {
			t.Errorf("header mình tạo phải đọc lại được: %q", Header(a))
		}
	})
}
