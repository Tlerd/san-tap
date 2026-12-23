package exercise

import (
	"errors"
	"slices"
	"testing"
	"time"
)

var start = time.Date(2030, 1, 4, 19, 0, 0, 0, time.UTC)

func before(d time.Duration) time.Time { return start.Add(-d) }

var day = before(24 * time.Hour)

func in(s Status) *Booking {
	b := New(start)
	switch s {
	case Confirmed:
		_ = b.Confirm(day)
	case Rejected:
		_ = b.Reject(day)
	case Cancelled:
		_ = b.Cancel(day)
	}
	return b
}

func TestLifecycle(t *testing.T) {
	t.Run("các bước hợp lệ", func(t *testing.T) {
		for _, s := range []Status{Confirmed, Rejected, Cancelled} {
			if got := in(s).Status(); got != s {
				t.Errorf("Từ PENDING muốn tới %s, nhận %s", s, got)
			}
		}
		b := in(Confirmed)
		if err := b.Cancel(day); err != nil || b.Status() != Cancelled {
			t.Errorf("Hủy đơn CONFIRMED trước một ngày phải được, nhận %v, trạng thái %s", err, b.Status())
		}
	})
	t.Run("trạng thái cuối không quay lại", func(t *testing.T) {
		for _, s := range []Status{Rejected, Cancelled} {
			b := in(s)
			for name, step := range map[string]func(time.Time) error{"Confirm": b.Confirm, "Reject": b.Reject, "Cancel": b.Cancel} {
				if err := step(day); !errors.Is(err, ErrBadState) {
					t.Errorf("%s khi đang %s: muốn ErrBadState, nhận %v", name, s, err)
				}
			}
			if b.Status() != s {
				t.Errorf("Đơn %s bị đổi thành %s", s, b.Status())
			}
		}
	})
	t.Run("đơn đã xác nhận không bị từ chối hay xác nhận lại", func(t *testing.T) {
		b := in(Confirmed)
		if err := b.Reject(day); !errors.Is(err, ErrBadState) {
			t.Errorf("Reject đơn CONFIRMED: muốn ErrBadState, nhận %v", err)
		}
		if err := b.Confirm(day); !errors.Is(err, ErrBadState) {
			t.Errorf("Confirm lần hai: muốn ErrBadState, nhận %v", err)
		}
		if b.Status() != Confirmed {
			t.Errorf("Trạng thái phải giữ CONFIRMED, nhận %s", b.Status())
		}
	})
	t.Run("luật 6 giờ chỉ áp cho đơn đã xác nhận", func(t *testing.T) {
		b := in(Confirmed)
		if err := b.Cancel(before(6*time.Hour - time.Minute)); !errors.Is(err, ErrCallOwner) {
			t.Errorf("Còn 5 giờ 59 phút: muốn ErrCallOwner, nhận %v", err)
		}
		if b.Status() != Confirmed {
			t.Errorf("Bị từ chối hủy thì vẫn CONFIRMED, nhận %s", b.Status())
		}
		if err := b.Cancel(before(6 * time.Hour)); err != nil {
			t.Errorf("Còn đúng 6 giờ phải hủy được, nhận %v", err)
		}
		if err := New(start).Cancel(before(time.Hour)); err != nil {
			t.Errorf("Đơn PENDING còn 1 giờ vẫn hủy được, nhận %v", err)
		}
	})
	t.Run("tới giờ chơi thì không đổi được nữa", func(t *testing.T) {
		for _, now := range []time.Time{start, start.Add(time.Minute)} {
			b := New(start)
			for name, step := range map[string]func(time.Time) error{"Confirm": b.Confirm, "Reject": b.Reject, "Cancel": b.Cancel} {
				if err := step(now); !errors.Is(err, ErrBadState) {
					t.Errorf("%s khi đã tới giờ chơi: muốn ErrBadState, nhận %v", name, err)
				}
			}
			c := in(Confirmed)
			if err := c.Cancel(now); !errors.Is(err, ErrBadState) {
				t.Errorf("Hủy đơn CONFIRMED khi đã tới giờ: muốn ErrBadState, nhận %v", err)
			}
		}
	})
	t.Run("lịch sử đúng và không sửa được từ ngoài", func(t *testing.T) {
		b := in(Confirmed)
		_ = b.Reject(day) // bước sai không được ghi
		_ = b.Cancel(day)
		want := []Status{Pending, Confirmed, Cancelled}
		h := b.History()
		if !slices.Equal(h, want) {
			t.Fatalf("History: muốn %v, nhận %v", want, h)
		}
		h[0] = Rejected
		if got := b.History(); !slices.Equal(got, want) {
			t.Errorf("Sửa kết quả History làm hỏng đơn: %v. Hãy trả bản sao", got)
		}
	})
}
