package exercise

import (
	"errors"
	"testing"
)

type half struct{}

func (half) Apply(total int, _ Booking) int { return total / 2 }

type minus struct{ n int }

func (m minus) Apply(total int, _ Booking) int { return total - m.n }

type spySaver struct {
	saved []Booking
	err   error
}

func (s *spySaver) Save(b Booking) error {
	if s.err != nil {
		return s.err
	}
	s.saved = append(s.saved, b)
	return nil
}

type spyNotifier struct {
	got []Booking
	err error
}

func (n *spyNotifier) Notify(b Booking) error {
	n.got = append(n.got, b)
	return n.err
}

func order() Booking { return Booking{ID: "B1", Court: 3, Hours: 2} }

func TestService(t *testing.T) {
	t.Run("rule áp đúng thứ tự và tổng được lưu", func(t *testing.T) {
		store := &spySaver{}
		r, err := NewService(store, 100000, []Rule{half{}, minus{10000}}).Book(order())
		if err != nil || r.Booking.Total != 90000 {
			t.Fatalf("200000 giảm nửa rồi trừ 10000: muốn 90000, nhận %d, lỗi %v", r.Booking.Total, err)
		}
		if len(store.saved) != 1 || store.saved[0].Total != 90000 {
			t.Errorf("Đơn lưu xuống phải có Total 90000, nhận %+v", store.saved)
		}
	})
	t.Run("lưu lỗi thì không báo tin", func(t *testing.T) {
		down := errors.New("database chết")
		n := &spyNotifier{}
		_, err := NewService(&spySaver{err: down}, 100000, nil, n).Book(order())
		if !errors.Is(err, down) {
			t.Errorf("Muốn lỗi của Saver, nhận %v", err)
		}
		if len(n.got) != 0 {
			t.Error("Chưa lưu được mà đã báo khách đặt thành công")
		}
	})
	t.Run("một kênh tin lỗi không làm hỏng đơn", func(t *testing.T) {
		sms := &spyNotifier{err: errors.New("hết tiền SMS")}
		zalo := &spyNotifier{}
		r, err := NewService(&spySaver{}, 100000, nil, sms, zalo).Book(order())
		if err != nil {
			t.Fatalf("Đơn đã lưu thì Book phải trả nil, nhận %v", err)
		}
		if len(sms.got) != 1 || len(zalo.got) != 1 || r.Failed != 1 {
			t.Errorf("Muốn cả hai kênh được gọi và Failed = 1, nhận sms=%d zalo=%d Failed=%d", len(sms.got), len(zalo.got), r.Failed)
		}
	})
	t.Run("MemoryStore dùng được từ zero value và tìm lại được", func(t *testing.T) {
		m := &MemoryStore{}
		if err := m.Save(order()); err != nil {
			t.Fatalf("Lưu đơn đầu: muốn nil, nhận %v", err)
		}
		if got, ok := m.Find("B1"); !ok || got.Court != 3 {
			t.Errorf("Save trả nil thì Find phải thấy đơn, nhận %+v, %v", got, ok)
		}
		if _, ok := m.Find("B2"); ok {
			t.Error("Đơn chưa lưu: muốn ok = false")
		}
	})
	t.Run("MemoryStore không đè đơn cũ", func(t *testing.T) {
		m := &MemoryStore{}
		_ = m.Save(Booking{ID: "B1", Court: 3})
		if err := m.Save(Booking{ID: "B1", Court: 9}); !errors.Is(err, ErrDuplicate) {
			t.Errorf("Lưu trùng ID: muốn ErrDuplicate, nhận %v", err)
		}
		if got, _ := m.Find("B1"); got.Court != 3 {
			t.Errorf("Đơn cũ bị đè thành sân %d. Bản cài đặt phải giữ lời hứa của Saver", got.Court)
		}
	})
	t.Run("Service chạy được với MemoryStore", func(t *testing.T) {
		s := NewService(&MemoryStore{}, 80000, nil)
		if _, err := s.Book(order()); err != nil {
			t.Fatalf("Đặt lần đầu: %v", err)
		}
		if _, err := s.Book(order()); !errors.Is(err, ErrDuplicate) {
			t.Errorf("Đặt lại cùng mã: muốn ErrDuplicate, nhận %v", err)
		}
	})
}
