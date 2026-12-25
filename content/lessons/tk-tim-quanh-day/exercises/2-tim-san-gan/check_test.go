package exercise

import (
	"math"
	"slices"
	"testing"
)

// Sân id i nằm cách q chừng i × 111 m về phía bắc.
var q = Point{10.85, 106.77}

func line(ids ...int) []Venue {
	var out []Venue
	for _, id := range ids {
		out = append(out, Venue{id, Point{q.Lat + float64(id)*0.001, q.Lon}})
	}
	return out
}

func ids(rs []Result) []int {
	var out []int
	for _, r := range rs {
		out = append(out, r.ID)
	}
	return out
}

func TestNearby(t *testing.T) {
	t.Run("haversine đúng theo vĩ độ", func(t *testing.T) {
		for _, c := range []struct {
			a, b Point
			want float64
		}{
			{Point{0, 0}, Point{1, 0}, 111195},
			{Point{60, 0}, Point{60, 1}, 55597},
			{q, q, 0},
		} {
			if got := Haversine(c.a, c.b); math.Abs(got-c.want) > 10 {
				t.Errorf("Haversine(%v, %v): muốn khoảng %.0f m, nhận %.0f", c.a, c.b, c.want, got)
			}
		}
	})

	t.Run("sân ngoài bán kính bị bỏ, gần đứng trước", func(t *testing.T) {
		got := Nearby(line(30, 2, 10, 1), q, 2000, 10, func(int) bool { return true })
		if !slices.Equal(ids(got), []int{1, 2, 10}) {
			t.Errorf("Muốn [1 2 10], nhận %v", ids(got))
		}
	})

	t.Run("bằng khoảng cách thì id nhỏ trước", func(t *testing.T) {
		at := Point{q.Lat + 0.001, q.Lon}
		got := Nearby([]Venue{{9, at}, {4, at}, {7, at}}, q, 2000, 10, func(int) bool { return true })
		if !slices.Equal(ids(got), []int{4, 7, 9}) {
			t.Errorf("Muốn [4 7 9], nhận %v", ids(got))
		}
	})

	t.Run("sân gần hết chỗ thì lấy tiếp sân xa hơn", func(t *testing.T) {
		got := Nearby(line(1, 2, 3, 4, 5), q, 2000, 2, func(id int) bool { return id > 3 })
		if !slices.Equal(ids(got), []int{4, 5}) {
			t.Errorf("Muốn [4 5], nhận %v: limit phải đặt sau lọc giờ trống", ids(got))
		}
	})

	t.Run("chỉ hỏi lịch khi cần và dừng khi đủ", func(t *testing.T) {
		var asked []int
		Nearby(line(5, 40, 1, 3, 2), q, 2000, 2, func(id int) bool {
			asked = append(asked, id)
			return id != 1
		})
		if !slices.Equal(asked, []int{1, 2, 3}) {
			t.Errorf("Muốn hỏi [1 2 3] rồi dừng, nhận %v", asked)
		}
	})
}
