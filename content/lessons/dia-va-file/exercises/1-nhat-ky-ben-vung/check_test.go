package exercise

import (
	"errors"
	"testing"
)

type fakeDisk struct {
	cache, durable      string
	appendErr, syncErr  error
}

func (d *fakeDisk) Read() string { return d.cache }
func (d *fakeDisk) Append(s string) error {
	if d.appendErr != nil {
		return d.appendErr
	}
	d.cache += s
	return nil
}
func (d *fakeDisk) Sync() error {
	if d.syncErr != nil {
		return d.syncErr
	}
	d.durable = d.cache
	return nil
}
func (d *fakeDisk) Truncate(n int) error {
	d.cache = d.cache[:n]
	d.durable = d.durable[:min(n, len(d.durable))]
	return nil
}

// crash giả lập mất điện: chỉ còn phần đã bền.
func (d *fakeDisk) crash() { d.cache = d.durable }

func open(t *testing.T, d *fakeDisk) *Store {
	t.Helper()
	s, err := Open(d)
	if err != nil {
		t.Fatalf("Open phải thành công, nhận %v", err)
	}
	return s
}

func wantOwner(t *testing.T, s *Store, slot, want string) {
	t.Helper()
	if got, _ := s.Owner(slot); got != want {
		t.Errorf("Khung %s: muốn người giữ là %q, nhận %q", slot, want, got)
	}
}

func torn() *fakeDisk {
	const data = "san1-19h|An\nsan2-19h|Bì"
	return &fakeDisk{cache: data, durable: data}
}

func TestStore(t *testing.T) {
	t.Run("đơn đã báo thành công còn sau khi mất điện", func(t *testing.T) {
		d := &fakeDisk{}
		if err := open(t, d).Book("san3-19h", "An"); err != nil {
			t.Fatalf("Đặt phải thành công, nhận %v", err)
		}
		d.crash()
		wantOwner(t, open(t, d), "san3-19h", "An")
	})
	t.Run("Sync lỗi thì không được báo thành công", func(t *testing.T) {
		s := open(t, &fakeDisk{syncErr: errors.New("đĩa lỗi")})
		if err := s.Book("san3-19h", "An"); err == nil {
			t.Error("Sync lỗi mà Book trả nil: khách sẽ tin đơn đã lưu")
		}
		wantOwner(t, s, "san3-19h", "")
	})
	t.Run("Append lỗi thì khung giờ vẫn trống", func(t *testing.T) {
		s := open(t, &fakeDisk{appendErr: errors.New("đĩa đầy")})
		if err := s.Book("san3-19h", "An"); err == nil {
			t.Error("Append lỗi mà Book trả nil")
		}
		wantOwner(t, s, "san3-19h", "")
	})
	t.Run("dòng cụt ở cuối bị bỏ qua", func(t *testing.T) {
		s := open(t, torn())
		wantOwner(t, s, "san1-19h", "An")
		wantOwner(t, s, "san2-19h", "")
	})
	t.Run("đơn mới sau dòng cụt không bị dính vào đuôi cụt", func(t *testing.T) {
		d := torn()
		if err := open(t, d).Book("san5-19h", "Cường"); err != nil {
			t.Fatalf("Đặt phải thành công, nhận %v", err)
		}
		d.crash()
		s := open(t, d)
		wantOwner(t, s, "san5-19h", "Cường")
		wantOwner(t, s, "san1-19h", "An")
		wantOwner(t, s, "san2-19h", "")
	})
	t.Run("khởi động lại vẫn từ chối đặt trùng", func(t *testing.T) {
		d := &fakeDisk{}
		_ = open(t, d).Book("san3-19h", "An")
		d.crash()
		if err := open(t, d).Book("san3-19h", "Bình"); !errors.Is(err, ErrTaken) {
			t.Errorf("Muốn ErrTaken sau khi khởi động lại, nhận %v", err)
		}
	})
}
