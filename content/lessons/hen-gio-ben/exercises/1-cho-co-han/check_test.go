package exercise

import (
	"errors"
	"slices"
	"testing"
	"time"
)

var t0 = time.Date(2026, 12, 26, 9, 0, 0, 0, time.UTC)

const ttl = 15 * time.Minute

func setup(ids ...int) *System {
	s := &System{Bookings: map[int]string{}, Waits: map[string]*Wait{}}
	for _, id := range ids {
		s.Bookings[id] = "pending"
	}
	return s
}

func ok(int) error { return nil }

func TestWait(t *testing.T) {
	t.Run("trả đúng hạn thì xác nhận, timer sau đó không đụng tới", func(t *testing.T) {
		s := setup(1)
		_ = s.Open(1, "a", t0, ttl)
		if got := s.Callback("a", t0.Add(time.Minute)); got != "confirmed" {
			t.Fatalf("Muốn confirmed, nhận %s", got)
		}
		if n := s.FireDue(t0.Add(time.Hour), 10, ok); n != 0 || s.Bookings[1] != "confirmed" {
			t.Errorf("Đơn đã trả không được hết hạn: muốn 0 dòng và confirmed, nhận %d và %s. FireDue chỉ lấy wait còn waiting", n, s.Bookings[1])
		}
	})

	t.Run("tới muộn khi timer chưa kịp chạy vẫn là late", func(t *testing.T) {
		s := setup(1)
		_ = s.Open(1, "a", t0, ttl)
		if got := s.Callback("a", t0.Add(ttl)); got != "late" || s.Bookings[1] != "pending" {
			t.Errorf("Đúng thời điểm hết hạn: muốn late và booking còn pending, nhận %s và %s. Đừng chờ timer để biết đã quá hạn", got, s.Bookings[1])
		}
	})

	t.Run("webhook trùng và token lạ", func(t *testing.T) {
		s := setup(1)
		_ = s.Open(1, "a", t0, ttl)
		s.Callback("a", t0)
		if got := s.Callback("a", t0); got != "duplicate" {
			t.Errorf("Lần gọi thứ hai muốn duplicate, nhận %s", got)
		}
		if got := s.Callback("zzz", t0); got != "unknown" {
			t.Errorf("Token lạ muốn unknown, nhận %s", got)
		}
		if err := s.Open(1, "b", t0, ttl); !errors.Is(err, ErrNotPending) {
			t.Errorf("Booking đã confirmed thì Open phải trả ErrNotPending, nhận %v", err)
		}
	})

	t.Run("đổi giờ thì token cũ hết tác dụng", func(t *testing.T) {
		s := setup(1)
		_ = s.Open(1, "old", t0, ttl)
		_ = s.Open(1, "new", t0.Add(10*time.Minute), ttl)
		if got := s.Callback("old", t0.Add(11*time.Minute)); got != "superseded" {
			t.Errorf("Token cũ muốn superseded, nhận %s", got)
		}
		if n := s.FireDue(t0.Add(16*time.Minute), 10, ok); n != 0 || s.Bookings[1] != "pending" {
			t.Errorf("Hạn của wait cũ không được làm hết hạn booking: nhận %d dòng, booking %s", n, s.Bookings[1])
		}
		if got := s.Callback("new", t0.Add(17*time.Minute)); got != "confirmed" {
			t.Errorf("Token mới còn hạn muốn confirmed, nhận %s", got)
		}
	})

	t.Run("mỗi nhịp tối đa limit dòng, cũ nhất trước, lỗi thì thử lại", func(t *testing.T) {
		s := setup(1, 2, 3)
		_ = s.Open(3, "c", t0.Add(2*time.Minute), ttl)
		_ = s.Open(1, "a", t0, ttl)
		_ = s.Open(2, "b", t0.Add(time.Minute), ttl)
		var calls []int
		failing := true
		release := func(id int) error {
			calls = append(calls, id)
			if id == 1 && failing {
				failing = false
				return errors.New("cổng lỗi")
			}
			return nil
		}
		now := t0.Add(time.Hour)
		if n := s.FireDue(now, 2, release); n != 1 || !slices.Equal(calls, []int{1, 2}) || s.Bookings[1] != "pending" {
			t.Fatalf("Nhịp đầu, limit 2: muốn gọi [1 2], 1 dòng xong, booking 1 còn pending. Nhận gọi %v, %d dòng, booking 1 %s", calls, n, s.Bookings[1])
		}
		s.FireDue(now, 2, release)
		if !slices.Equal(calls, []int{1, 2, 1, 3}) {
			t.Errorf("Nhịp hai muốn gọi tiếp 1 rồi 3, nhận tất cả %v", calls)
		}
		if n := s.FireDue(now, 2, release); n != 0 {
			t.Errorf("Không còn gì đến hạn mà vẫn xử lý %d dòng", n)
		}
	})
}
