package exercise

import (
	"slices"
	"testing"
)

// Ngày ví dụ: tổng 54 giờ máy, đỉnh 8.
var day = []int{0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 1, 2, 2, 1, 1, 2, 3, 5, 7, 8, 7, 4, 2, 1}

func monthlyRef(load []int, p Price, n int) int {
	extra := 0
	for _, x := range load {
		extra += max(0, x-n)
	}
	total := extra * p.CloudHour * 30
	if n > 0 {
		total += (n+p.Spare)*p.PerServer + p.OpsMonthly
	}
	return total
}

func check(t *testing.T, load []int, p Price, wantN int, why string) {
	t.Helper()
	orig := slices.Clone(load)
	n, cost := Best(load, p)
	want := monthlyRef(orig, p, wantN)
	if n != wantN || cost != want {
		t.Errorf("Muốn n=%d, tiền %d vì %s. Nhận n=%d, tiền %d", wantN, want, why, n, cost)
	}
	if !slices.Equal(load, orig) {
		t.Errorf("Không được sửa load của người gọi")
	}
}

func TestBest(t *testing.T) {
	t.Run("công vận hành đắt thì ở hẳn cloud", func(t *testing.T) {
		check(t, day, Price{PerServer: 1000, Spare: 1, OpsMonthly: 1_000_000, CloudHour: 10}, 0, "tiền công lớn hơn cả hóa đơn cloud")
	})
	t.Run("tải phẳng thì mua hết", func(t *testing.T) {
		flat := []int{5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5}
		check(t, flat, Price{PerServer: 3000, Spare: 1, OpsMonthly: 5000, CloudHour: 10}, 5, "mỗi máy thuê suốt tháng tốn 7200, đắt hơn máy riêng 3000")
	})
	t.Run("có đỉnh nhọn thì mua phần nền và thuê phần đỉnh", func(t *testing.T) {
		// Máy nền thứ k đáng mua khi số giờ cần tới nó x 300 > 3000, tức hơn 10 giờ.
		check(t, day, Price{PerServer: 3000, Spare: 0, OpsMonthly: 1000, CloudHour: 10}, 2, "chỉ máy thứ 1 và 2 được dùng hơn 10 giờ mỗi ngày")
	})
	t.Run("máy dự phòng cũng là tiền", func(t *testing.T) {
		check(t, day, Price{PerServer: 3000, Spare: 3, OpsMonthly: 1000, CloudHour: 10}, 0, "thêm 3 máy dự phòng làm phương án lai đắt hơn thuê hết")
	})
	t.Run("bằng tiền thì sở hữu ít hơn", func(t *testing.T) {
		one := []int{1, 1, 1, 1, 1, 1, 1, 1, 1, 1}
		check(t, one, Price{PerServer: 3000, Spare: 0, OpsMonthly: 0, CloudHour: 10}, 0, "thuê và mua cùng 3000, hòa thì không mua")
	})
}
