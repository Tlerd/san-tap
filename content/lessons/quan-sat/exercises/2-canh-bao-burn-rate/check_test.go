package exercise

import (
	"math"
	"testing"
)

const slo = 0.999

func mins(n, total, bad int) []Minute {
	out := make([]Minute, n)
	for i := range out {
		out[i] = Minute{total, bad}
	}
	return out
}

func TestAlert(t *testing.T) {
	t.Run("burn rate cộng cả cửa sổ rồi mới chia", func(t *testing.T) {
		got := BurnRate([]Minute{{1, 1}, {999, 0}}, slo)
		if math.Abs(got-1) > 1e-6 {
			t.Errorf("1 lỗi trong 1000 request: muốn burn rate 1, nhận %.1f. Phút vắng khách không được nặng bằng phút đông.", got)
		}
		if BurnRate(nil, slo) != 0 || BurnRate(mins(3, 0, 0), slo) != 0 {
			t.Error("không có request thì burn rate là 0")
		}
	})
	t.Run("sự cố kéo dài thì gọi", func(t *testing.T) {
		if !ShouldPage(mins(60, 100, 3), slo) {
			t.Error("lỗi 3% suốt một giờ (burn rate 30): muốn true")
		}
		if !ShouldPage(mins(10, 100, 3), slo) {
			t.Error("mới có 10 phút dữ liệu, lỗi 3%: muốn true")
		}
	})
	t.Run("chớp nhoáng thì không gọi", func(t *testing.T) {
		h := append(mins(58, 100, 0), mins(2, 100, 10)...)
		if ShouldPage(h, slo) {
			t.Error("2 phút lỗi trong một giờ chưa đáng đánh thức ai. Cần cả cửa sổ 60 phút.")
		}
	})
	t.Run("đã hồi phục thì ngừng gọi", func(t *testing.T) {
		h := append(mins(50, 100, 5), mins(10, 100, 0)...)
		if ShouldPage(h, slo) {
			t.Error("10 phút gần nhất sạch lỗi: muốn false. Cần cả cửa sổ 5 phút.")
		}
	})
	t.Run("chỉ tính 60 phút gần nhất", func(t *testing.T) {
		h := append(mins(600, 1000, 0), mins(60, 100, 3)...)
		if !ShouldPage(h, slo) {
			t.Error("một giờ gần nhất lỗi 3%: muốn true dù mười giờ trước đó sạch")
		}
	})
}
