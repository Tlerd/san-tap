package exercise

import (
	"math"
	"testing"
)

func h(a, b, c, inf float64) []Bucket {
	return []Bucket{{0.1, a}, {0.5, b}, {1, c}, {math.Inf(1), inf}}
}

func near(t *testing.T, got, want float64, why string) {
	t.Helper()
	if math.Abs(got-want) > 1e-9 || math.IsNaN(got) {
		t.Errorf("%s: muốn %g, nhận %g", why, want, got)
	}
}

func TestQuantile(t *testing.T) {
	t.Run("nội suy trong khoảng", func(t *testing.T) {
		near(t, Quantile(0.99, h(900, 980, 1000, 1000)), 0.75, "hạng 990 nằm giữa 980 và 1000 nên ra 0,75, không phải ranh giới 1")
		near(t, Quantile(0.5, h(900, 980, 1000, 1000)), 0.1*500/900, "khoảng đầu tiên nội suy từ 0")
	})
	t.Run("gộp trước rồi mới tính", func(t *testing.T) {
		busy, slow := h(9900, 9900, 9900, 9900), h(0, 0, 100, 100)
		near(t, Quantile(0.99, busy, slow), 0.1, "Pod chậm chỉ có 100 trên 10.000 request. Trung bình hai p99 sẽ ra khoảng 0,55")
		near(t, Quantile(0.995, busy, slow), 0.75, "p99.5 đã rơi vào nhóm chậm")
	})
	t.Run("vượt khoảng cuối", func(t *testing.T) {
		near(t, Quantile(0.99, h(10, 20, 30, 100)), 1, "rơi vào +Inf thì chỉ biết là ít nhất 1 giây")
	})
	t.Run("không có dữ liệu", func(t *testing.T) {
		if !math.IsNaN(Quantile(0.99)) || !math.IsNaN(Quantile(0.99, h(0, 0, 0, 0))) {
			t.Error("không có quan sát nào: muốn NaN, trả 0 sẽ trông như rất nhanh")
		}
	})
	t.Run("không sửa dữ liệu gốc", func(t *testing.T) {
		a, b := h(1, 2, 3, 4), h(1, 2, 3, 4)
		Quantile(0.5, a, b)
		if a[0].Count != 1 || b[0].Count != 1 {
			t.Errorf("histogram của Pod bị cộng đè: %v", a)
		}
		near(t, Quantile(0.5, a), 0.5, "gọi lại trên một Pod phải ra kết quả đúng")
	})
}
