package exercise

import (
	"maps"
	"slices"
	"testing"
	"time"
)

func ev(id, version int, status string, sec int) Event {
	return Event{BookingID: id, Version: version, Status: status, At: time.Date(2026, 1, 2, 19, 0, sec, 0, time.UTC)}
}

func want(t *testing.T, v *View, id int, history ...string) {
	t.Helper()
	if got := v.History(id); !slices.Equal(got, history) {
		t.Errorf("Lịch sử đơn %d: muốn %v, nhận %v", id, history, got)
	}
}

func TestView(t *testing.T) {
	t.Run("giờ của máy gửi sai vẫn đúng thứ tự", func(t *testing.T) {
		v := NewView()
		v.Apply(ev(77, 1, "CONFIRMED", 5))
		v.Apply(ev(77, 2, "CANCELLED", 9))
		v.Apply(ev(77, 3, "REFUNDED", 4))
		want(t, v, 77, "CONFIRMED", "CANCELLED", "REFUNDED")
		if v.Status(77) != "REFUNDED" {
			t.Errorf("Trạng thái: muốn REFUNDED (version 3), nhận %q. Đừng so At", v.Status(77))
		}
	})

	t.Run("tin lặp không tạo dòng mới", func(t *testing.T) {
		v := NewView()
		v.Apply(ev(1, 1, "PENDING", 1))
		v.Apply(ev(1, 2, "CONFIRMED", 2))
		v.Apply(ev(1, 1, "PENDING", 30))
		v.Apply(ev(1, 2, "CONFIRMED", 31))
		want(t, v, 1, "PENDING", "CONFIRMED")
	})

	t.Run("tin nhảy cóc phải chờ tin còn thiếu", func(t *testing.T) {
		v := NewView()
		v.Apply(ev(2, 1, "PENDING", 1))
		v.Apply(ev(2, 4, "REFUNDED", 2))
		v.Apply(ev(2, 3, "CANCELLED", 3))
		want(t, v, 2, "PENDING")
		if m := v.Missing(); !maps.Equal(m, map[int]int{2: 2}) {
			t.Errorf("Missing: muốn đơn 2 thiếu version 2, nhận %v", m)
		}
		v.Apply(ev(2, 2, "CONFIRMED", 4))
		want(t, v, 2, "PENDING", "CONFIRMED", "CANCELLED", "REFUNDED")
		if m := v.Missing(); len(m) != 0 {
			t.Errorf("Đã đủ tin: muốn Missing rỗng, nhận %v", m)
		}
	})

	t.Run("hai đơn không chặn nhau", func(t *testing.T) {
		v := NewView()
		v.Apply(ev(3, 2, "CONFIRMED", 1))
		v.Apply(ev(4, 1, "PENDING", 2))
		want(t, v, 4, "PENDING")
		want(t, v, 3)
		if v.Status(3) != "" {
			t.Errorf("Đơn 3 chưa có version 1: muốn trạng thái rỗng, nhận %q", v.Status(3))
		}
		if m := v.Missing(); !maps.Equal(m, map[int]int{3: 1}) {
			t.Errorf("Missing: muốn chỉ đơn 3 thiếu version 1, nhận %v", m)
		}
	})
}
