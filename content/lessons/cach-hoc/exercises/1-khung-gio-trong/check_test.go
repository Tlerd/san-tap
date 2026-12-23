package exercise

import (
	"slices"
	"testing"
)

func TestFreeRanges(t *testing.T) {
	check := func(t *testing.T, busy, want []Range) {
		t.Helper()
		got := FreeRanges(1020, 1320, slices.Clone(busy))
		if !slices.Equal(got, want) {
			t.Errorf("Mở 1020, đóng 1320, bận %v: muốn %v, nhận %v", busy, want, got)
		}
	}
	t.Run("chưa ai đặt thì trống cả buổi", func(t *testing.T) {
		check(t, nil, []Range{{1020, 1320}})
	})
	t.Run("một khoảng bận ở giữa chia buổi làm hai", func(t *testing.T) {
		check(t, []Range{{1080, 1140}}, []Range{{1020, 1080}, {1140, 1320}})
	})
	t.Run("khoảng bận đưa vào không theo thứ tự", func(t *testing.T) {
		check(t, []Range{{1200, 1260}, {1080, 1140}}, []Range{{1020, 1080}, {1140, 1200}, {1260, 1320}})
	})
	t.Run("khoảng bận nằm lọt trong khoảng khác", func(t *testing.T) {
		check(t, []Range{{1080, 1260}, {1110, 1140}}, []Range{{1020, 1080}, {1260, 1320}})
	})
	t.Run("khe ngắn hơn 60 phút bị bỏ", func(t *testing.T) {
		check(t, []Range{{1080, 1140}, {1170, 1260}}, []Range{{1020, 1080}, {1260, 1320}})
	})
	t.Run("khoảng bận lấn ra ngoài giờ mở cửa", func(t *testing.T) {
		check(t, []Range{{960, 1080}, {1380, 1440}}, []Range{{1080, 1320}})
	})
	t.Run("không sửa slice của người gọi", func(t *testing.T) {
		busy := []Range{{1200, 1260}, {1080, 1140}}
		orig := slices.Clone(busy)
		FreeRanges(1020, 1320, busy)
		if !slices.Equal(busy, orig) {
			t.Errorf("busy của người gọi bị đổi từ %v thành %v. Hãy chép bằng slices.Clone trước khi sắp xếp", orig, busy)
		}
	})
}
