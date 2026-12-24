package exercise

import (
	"errors"
	"testing"
)

type fakeStore struct {
	rows []Booking
	err  error
}

func (f *fakeStore) Save(b Booking) error {
	if f.err != nil {
		return f.err
	}
	f.rows = append(f.rows, b)
	return nil
}
func (f *fakeStore) Count() int { return len(f.rows) }

type fakeKit struct{ err error }

func (k fakeKit) Charge(int64) (string, error) { return "fake-txn", k.err }
func (k fakeKit) ReceiptNo(n int) string       { return "F-" + string(rune('0'+n)) }

func TestApp(t *testing.T) {
	t.Run("hai service không dùng chung kho", func(t *testing.T) {
		a, b := &fakeStore{}, &fakeStore{}
		first, err1 := NewService(a, fakeKit{}).Book(1, 100)
		second, err2 := NewService(b, fakeKit{}).Book(2, 200)
		if err1 != nil || err2 != nil {
			t.Fatalf("Lỗi không mong đợi: %v, %v", err1, err2)
		}
		if len(a.rows) != 1 || len(b.rows) != 1 || first != "F-1" || second != "F-1" {
			t.Errorf("Mỗi service phải lưu vào kho được truyền vào: kho A %d đơn, kho B %d đơn, biên lai %q và %q", len(a.rows), len(b.rows), first, second)
		}
	})
	t.Run("dùng đúng kit được truyền vào", func(t *testing.T) {
		s := &fakeStore{}
		no, err := NewService(s, fakeKit{}).Book(3, 150)
		if err != nil || len(s.rows) != 1 || s.rows[0] != (Booking{3, 150, "fake-txn"}) || no != "F-1" {
			t.Errorf("Muốn lưu giao dịch của kit giả và biên lai F-1, nhận %q, %v (lỗi: %v)", no, s.rows, err)
		}
	})
	t.Run("thu tiền lỗi thì không lưu", func(t *testing.T) {
		boom := errors.New("thẻ bị từ chối")
		s := &fakeStore{}
		no, err := NewService(s, fakeKit{boom}).Book(1, 100)
		if !errors.Is(err, boom) || no != "" || len(s.rows) != 0 {
			t.Errorf("Muốn lỗi thu tiền, không biên lai, không lưu. Nhận %q, %d đơn, lỗi: %v", no, len(s.rows), err)
		}
	})
	t.Run("lưu lỗi thì báo ra ngoài", func(t *testing.T) {
		boom := errors.New("đĩa đầy")
		if _, err := NewService(&fakeStore{err: boom}, fakeKit{}).Book(1, 100); !errors.Is(err, boom) {
			t.Errorf("Muốn lỗi của kho, nhận %v", err)
		}
	})
	t.Run("lắp đúng bộ theo môi trường", func(t *testing.T) {
		for _, c := range []struct{ env, key, want string }{{"production", "k", "HD-0001"}, {"sandbox", "", "TEST-0001"}} {
			s := &fakeStore{}
			svc, err := Wire(c.env, c.key, s)
			if err != nil {
				t.Fatalf("Wire(%q): %v", c.env, err)
			}
			no, err := svc.Book(1, 100)
			if err != nil || no != c.want || len(s.rows) != 1 {
				t.Errorf("Wire(%q): muốn biên lai %q và 1 đơn trong kho truyền vào, nhận %q, %d đơn", c.env, c.want, no, len(s.rows))
			}
		}
	})
	t.Run("cấu hình nguy hiểm bị từ chối", func(t *testing.T) {
		for _, c := range [][2]string{{"production", ""}, {"", "k"}, {"prod", "k"}} {
			if svc, err := Wire(c[0], c[1], &fakeStore{}); err == nil || svc != nil {
				t.Errorf("Wire(%q, %q): muốn lỗi và service nil", c[0], c[1])
			}
		}
	})
}
