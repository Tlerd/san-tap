package exercise

import (
	"fmt"
	"strings"
	"testing"
)

func make200() []Line {
	out := make([]Line, 200)
	for i := range out {
		out[i] = Line{i%12 + 1, i%17 + 5, 80000 + i*1000}
	}
	return out
}

var sink string

func TestReport(t *testing.T) {
	t.Run("một dòng đúng định dạng", func(t *testing.T) {
		got := Report([]Line{{3, 19, 120000}})
		if got != "san 3 luc 19h gia 120000\n" {
			t.Errorf("Muốn %q, nhận %q", "san 3 luc 19h gia 120000\n", got)
		}
	})

	t.Run("danh sách rỗng", func(t *testing.T) {
		if got := Report(nil); got != "" {
			t.Errorf("Muốn chuỗi rỗng, nhận %q", got)
		}
	})

	t.Run("200 dòng giống kết quả chuẩn", func(t *testing.T) {
		in := make200()
		var want strings.Builder
		for _, l := range in {
			fmt.Fprintf(&want, "san %d luc %dh gia %d\n", l.Court, l.Hour, l.Price)
		}
		if got := Report(in); got != want.String() {
			t.Errorf("Kết quả khác bản chuẩn: dài %d, muốn %d", len(got), want.Len())
		}
	})

	t.Run("tối đa 3 lần cấp phát", func(t *testing.T) {
		in := make200()
		n := testing.AllocsPerRun(50, func() { sink = Report(in) })
		if n > 3 {
			t.Errorf("Cấp phát %v lần cho 200 dòng, muốn tối đa 3. Bỏ += và Sprintf trong vòng lặp, và Grow trước", n)
		}
	})
}
