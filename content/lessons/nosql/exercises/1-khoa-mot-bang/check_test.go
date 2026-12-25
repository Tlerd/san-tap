package exercise

import (
	"slices"
	"strings"
	"testing"
	"time"
)

type mem struct{ rows map[[2]string]Item }

func load(bs ...Booking) *mem {
	m := &mem{map[[2]string]Item{}}
	for _, b := range bs {
		for _, it := range Items(b) {
			m.rows[[2]string{it.PK, it.SK}] = it
		}
	}
	return m
}

func (m *mem) Query(pk, from, to string) []Item {
	var out []Item
	for _, it := range m.rows {
		if it.PK == pk && it.SK >= from && it.SK < to {
			out = append(out, it)
		}
	}
	slices.SortFunc(out, func(a, b Item) int { return strings.Compare(a.SK, b.SK) })
	return out
}

func ids(items []Item) string {
	var s []string
	for _, it := range items {
		s = append(s, it.ID)
	}
	return strings.Join(s, ",")
}

func at(s string) time.Time {
	t, err := time.Parse(time.RFC3339, s)
	if err != nil {
		panic(err)
	}
	return t
}

func TestKeys(t *testing.T) {
	t.Run("một ngày của sân theo đúng giờ, kể cả 9 giờ và 10 giờ", func(t *testing.T) {
		m := load(
			Booking{"b2", 3, "an", at("2026-12-05T10:00:00Z")},
			Booking{"b1", 3, "an", at("2026-12-05T09:00:00Z")},
			Booking{"b3", 3, "chi", at("2026-12-06T07:00:00Z")},
			Booking{"b4", 5, "chi", at("2026-12-05T09:00:00Z")},
		)
		if got := ids(CourtDay(m, 3, at("2026-12-05T15:00:00Z"))); got != "b1,b2" {
			t.Fatalf("Muốn b1,b2 nhận %q", got)
		}
	})

	t.Run("hai đơn cùng giờ không đè lên nhau", func(t *testing.T) {
		m := load(Booking{"b1", 3, "an", at("2026-12-05T09:00:00Z")}, Booking{"b2", 3, "binh", at("2026-12-05T09:00:00Z")})
		if got := ids(CourtDay(m, 3, at("2026-12-05T00:00:00Z"))); got != "b1,b2" {
			t.Fatalf("Cả hai đơn phải còn: muốn b1,b2 nhận %q", got)
		}
	})

	t.Run("giờ có múi +07 được đổi về UTC", func(t *testing.T) {
		m := load(Booking{"b1", 3, "an", at("2026-12-06T06:00:00+07:00")})
		if got := ids(CourtDay(m, 3, at("2026-12-05T12:00:00Z"))); got != "b1" {
			t.Fatalf("06:00+07 ngày 6 là 23:00 UTC ngày 5: muốn b1, nhận %q", got)
		}
	})

	t.Run("đơn sắp tới của khách, cuối tháng cuối năm vẫn đúng", func(t *testing.T) {
		m := load(
			Booking{"cu", 3, "an", at("2026-12-01T09:00:00Z")},
			Booking{"nay", 5, "an", at("2026-12-31T23:00:00Z")},
			Booking{"sau", 3, "an", at("2027-01-02T09:00:00Z")},
			Booking{"khac", 3, "anh", at("2027-01-03T09:00:00Z")},
		)
		if got := ids(UserUpcoming(m, "an", at("2026-12-31T23:00:00Z"))); got != "nay,sau" {
			t.Fatalf("Muốn nay,sau nhận %q", got)
		}
	})
}
