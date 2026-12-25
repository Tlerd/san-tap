package exercise

import (
	"maps"
	"slices"
	"testing"
	"time"
)

func utc(month time.Month, day, hour int) time.Time {
	return time.Date(2026, month, day, hour, 0, 0, 0, time.UTC)
}

var closed = utc(10, 3, 0)

func check(t *testing.T, events []Event, billed, adjust map[string]int) {
	t.Helper()
	b, a := Statement(events, 2026, time.September, closed)
	if !maps.Equal(b, billed) || !maps.Equal(a, adjust) {
		t.Errorf("muốn billed=%v adjust=%v, nhận billed=%v adjust=%v", billed, adjust, b, a)
	}
}

func TestBilling(t *testing.T) {
	t.Run("tháng 9 bắt đầu lúc 17 giờ UTC ngày 31 tháng 8", func(t *testing.T) {
		in, out := utc(8, 31, 18), utc(9, 30, 18)
		check(t, []Event{{"a", "san-a", in, in}, {"b", "san-a", out, out}}, map[string]int{"san-a": 1}, map[string]int{})
	})
	t.Run("gửi lặp và đảo thứ tự vẫn một lượt, theo bản nhận sớm nhất", func(t *testing.T) {
		at := utc(9, 10, 5)
		early, late := Event{"a", "san-a", at, at}, Event{"a", "san-a", at, utc(10, 4, 0)}
		check(t, []Event{early, late}, map[string]int{"san-a": 1}, map[string]int{})
		check(t, []Event{late, early}, map[string]int{"san-a": 1}, map[string]int{})
	})
	t.Run("tới sau ngày chốt thì thành điều chỉnh", func(t *testing.T) {
		check(t, []Event{{"a", "san-a", utc(9, 30, 10), utc(10, 5, 0)}, {"b", "san-b", utc(9, 30, 10), closed}},
			map[string]int{"san-b": 1}, map[string]int{"san-a": 1})
	})
	t.Run("tổng bằng nhau nhưng từng sân lệch", func(t *testing.T) {
		got := Mismatch(map[string]int{"san-b": 490, "san-a": 510}, map[string]int{"san-a": 500, "san-b": 500})
		if !slices.Equal(got, []string{"san-a", "san-b"}) {
			t.Errorf("muốn [san-a san-b], nhận %v", got)
		}
	})
	t.Run("sân chỉ có ở một bên cũng là lệch, sân khớp thì không", func(t *testing.T) {
		got := Mismatch(map[string]int{"san-a": 5, "san-c": 1}, map[string]int{"san-a": 5, "san-d": 2})
		if !slices.Equal(got, []string{"san-c", "san-d"}) {
			t.Errorf("muốn [san-c san-d], nhận %v", got)
		}
	})
}
