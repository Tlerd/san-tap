package exercise

import (
	"errors"
	"testing"
)

func slot(t *testing.T, a, b int) Slot {
	t.Helper()
	s, err := NewSlot(a, b)
	if err != nil {
		t.Fatalf("NewSlot(%d, %d) là khung hợp lệ nhưng báo lỗi: %v", a, b, err)
	}
	return s
}

func TestSlot(t *testing.T) {
	t.Run("từ chối khung sai", func(t *testing.T) {
		for _, c := range [][2]int{{1080, 1080}, {1140, 1080}, {1080, 1110}, {1095, 1155}, {-30, 60}, {1380, 1470}} {
			if _, err := NewSlot(c[0], c[1]); !errors.Is(err, ErrBadSlot) {
				t.Errorf("NewSlot(%d, %d): muốn ErrBadSlot, nhận %v", c[0], c[1], err)
			}
		}
	})
	t.Run("nhận khung ở hai đầu ngày", func(t *testing.T) {
		slot(t, 0, 60)
		slot(t, 1380, 1440)
	})

	rate := Rate{Normal: 80_000, Peak: 120_000}
	price := func(a, b int, want int64) func(*testing.T) {
		return func(t *testing.T) {
			if got := slot(t, a, b).Price(rate); got != want {
				t.Errorf("Giá khung %d-%d: muốn %d, nhận %d. Tính giá theo từng nửa giờ.", a, b, want, got)
			}
		}
	}
	t.Run("vắt qua mốc 17 giờ", price(990, 1050, 100_000))
	t.Run("vắt qua mốc 22 giờ", price(1290, 1350, 100_000))
	t.Run("trọn trong cao điểm", price(1080, 1200, 240_000))

	overlap := func(a, b, c, d int, want bool) func(*testing.T) {
		return func(t *testing.T) {
			x, y := slot(t, a, b), slot(t, c, d)
			if x.Overlaps(y) != want || y.Overlaps(x) != want {
				t.Errorf("%d-%d và %d-%d: muốn trùng = %v (theo cả hai chiều)", a, b, c, d, want)
			}
		}
	}
	t.Run("nối đuôi nhau thì không trùng", overlap(1080, 1140, 1140, 1200, false))
	t.Run("chồng nửa giờ thì trùng", overlap(1080, 1200, 1170, 1230, true))
	t.Run("lượt nằm trong lượt khác", overlap(1080, 1260, 1140, 1200, true))
}
