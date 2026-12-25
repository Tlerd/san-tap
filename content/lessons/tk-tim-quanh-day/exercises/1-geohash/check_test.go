package exercise

import (
	"slices"
	"testing"
)

func TestGeohash(t *testing.T) {
	t.Run("mã đúng chuẩn", func(t *testing.T) {
		if got := Encode(57.64911, 10.40744, 11); got != "u4pruydqqvj" {
			t.Errorf("Muốn u4pruydqqvj, nhận %s", got)
		}
		if got := Encode(10.7769, 106.7009, 2); got != "w3" {
			t.Errorf("TP.HCM phải bắt đầu bằng w3, nhận %s", got)
		}
	})

	t.Run("chín ô khác nhau, có ô của mình", func(t *testing.T) {
		got := Neighborhood(10.85, 106.77, 5)
		slices.Sort(got)
		if len(slices.Compact(got)) != 9 || !slices.Contains(got, Encode(10.85, 106.77, 5)) {
			t.Errorf("Muốn 9 ô không lặp gồm ô của mình, nhận %v", got)
		}
	})

	t.Run("sân sát bên kia biên vẫn nằm trong danh sách", func(t *testing.T) {
		// Kinh tuyến 0 chia đôi hai ô: hai điểm cách nhau chừng 20 m.
		cells := Neighborhood(51.5, -0.0001, 6)
		if want := Encode(51.5, 0.0001, 6); !slices.Contains(cells, want) {
			t.Errorf("Thiếu ô %s bên kia biên, nhận %v", want, cells)
		}
		for _, d := range [][2]float64{{0.004, 0}, {-0.004, 0}, {0, 0.008}, {0.004, -0.008}} {
			if want := Encode(10.85+d[0], 106.77+d[1], 6); !slices.Contains(Neighborhood(10.85, 106.77, 6), want) {
				t.Errorf("Thiếu ô lân cận %s theo hướng %v", want, d)
			}
		}
	})

	t.Run("vòng qua kinh tuyến 180", func(t *testing.T) {
		cells := Neighborhood(0.5, 179.9999, 5)
		if want := Encode(0.5, -179.9999, 5); !slices.Contains(cells, want) {
			t.Errorf("Thiếu ô %s ở phía bên kia, nhận %v", want, cells)
		}
	})

	t.Run("sát cực thì ít ô hơn", func(t *testing.T) {
		if got := Neighborhood(89.999, 10, 4); len(got) != 6 {
			t.Errorf("Ở hàng ô sát cực chỉ có 6 ô, nhận %d: %v", len(got), got)
		}
	})
}
