package exercise

import (
	"errors"
	"slices"
	"testing"
)

func store() *Store {
	return &Store{
		Bookings: map[int]Booking{7: {ID: 7, Status: "CONFIRMED", Version: 4}, 8: {ID: 8, Status: "PENDING", Version: 1}},
		Held:     map[int]bool{7: true, 8: true},
	}
}

func untouched(t *testing.T, s *Store, why string) {
	t.Helper()
	b := s.Bookings[7]
	if b.Status != "CONFIRMED" || b.Version != 4 || !s.Held[7] || len(s.Audit) != 0 {
		t.Errorf("%s: không được để lại dấu vết, nhận trạng thái %s, version %d, giữ chỗ %v, nhật ký %v", why, b.Status, b.Version, s.Held[7], s.Audit)
	}
	if s.Open != 0 {
		t.Errorf("%s: còn %d transaction chưa đóng", why, s.Open)
	}
}

func TestCancel(t *testing.T) {
	t.Run("thành công thì cả ba thay đổi cùng vào, một commit", func(t *testing.T) {
		s := store()
		if err := CancelBooking(s, 7, 4); err != nil {
			t.Fatalf("Muốn hủy được, nhận %v", err)
		}
		b := s.Bookings[7]
		if b.Status != "CANCELLED" || b.Version != 5 || s.Held[7] || !slices.Equal(s.Audit, []string{"cancel 7"}) || s.Commits != 1 || s.Open != 0 {
			t.Errorf("Muốn CANCELLED, version 5, trả chỗ, nhật ký [cancel 7], 1 commit. Nhận %+v, giữ chỗ %v, nhật ký %v, %d commit", b, s.Held[7], s.Audit, s.Commits)
		}
	})

	for _, step := range []string{"save", "free", "audit", "commit"} {
		t.Run("lỗi ở bước "+step+" thì rollback hết", func(t *testing.T) {
			s := store()
			s.FailOn = step
			if err := CancelBooking(s, 7, 4); err == nil {
				t.Errorf("Bước %s lỗi mà CancelBooking vẫn trả nil", step)
			}
			untouched(t, s, "Lỗi ở bước "+step)
		})
	}

	t.Run("version cũ, không tìm thấy, sai trạng thái", func(t *testing.T) {
		s := store()
		if err := CancelBooking(s, 7, 3); !errors.Is(err, ErrConflict) {
			t.Errorf("Client thấy version 3, hiện là 4: muốn ErrConflict, nhận %v", err)
		}
		if err := CancelBooking(s, 99, 1); !errors.Is(err, ErrNotFound) {
			t.Errorf("Mã 99: muốn ErrNotFound, nhận %v", err)
		}
		if err := CancelBooking(s, 8, 1); !errors.Is(err, ErrNotCancellable) {
			t.Errorf("Đơn PENDING: muốn ErrNotCancellable, nhận %v", err)
		}
		untouched(t, s, "Bị từ chối")
	})

	t.Run("panic vẫn rollback và vẫn bay ra ngoài", func(t *testing.T) {
		s := store()
		func() {
			defer func() {
				if recover() == nil {
					t.Error("WithTx không được nuốt panic")
				}
			}()
			_ = WithTx(s, func(tx *Tx) error {
				_ = tx.Save(Booking{ID: 7, Status: "CANCELLED"})
				panic("hỏng")
			})
		}()
		untouched(t, s, "panic")
	})
}
