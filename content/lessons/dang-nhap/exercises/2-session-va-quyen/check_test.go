package exercise

import (
	"errors"
	"testing"
	"time"
)

type clock struct{ t time.Time }

func setup() (*Service, *clock) {
	c := &clock{time.Date(2026, 11, 20, 8, 0, 0, 0, time.UTC)}
	return NewService(func() time.Time { return c.t }, map[int]Booking{
		40: {Owner: 1, Status: "CONFIRMED"},
		41: {Owner: 2, Status: "CONFIRMED"},
	}), c
}

func TestAuth(t *testing.T) {
	t.Run("token ngẫu nhiên và không lưu thô", func(t *testing.T) {
		s, _ := setup()
		a, b := s.Login(1), s.Login(1)
		if a == b || len(a) < 22 {
			t.Fatalf("Mỗi lần đăng nhập cần một token ngẫu nhiên dài, nhận %q và %q", a, b)
		}
		if _, ok := s.sessions[a]; ok || len(s.sessions) != 2 {
			t.Errorf("Khóa của sessions phải là hash của token, mỗi phiên một dòng")
		}
	})

	t.Run("chủ booking hủy được, token giả thì không", func(t *testing.T) {
		s, _ := setup()
		if err := s.Cancel("user-1", 40); !errors.Is(err, ErrUnauthorized) {
			t.Fatalf("Token bịa phải bị ErrUnauthorized, nhận %v", err)
		}
		if err := s.Cancel(s.Login(1), 40); err != nil || s.bookings[40].Status != "CANCELLED" {
			t.Fatalf("Chủ phải hủy được booking 40, lỗi %v, trạng thái %q", err, s.bookings[40].Status)
		}
	})

	t.Run("không hủy được booking của người khác", func(t *testing.T) {
		s, _ := setup()
		token := s.Login(2)
		if err := s.Cancel(token, 40); !errors.Is(err, ErrNotFound) {
			t.Errorf("User 2 hủy booking của user 1: muốn ErrNotFound (IDOR), nhận %v", err)
		}
		if s.bookings[40].Status != "CONFIRMED" {
			t.Errorf("Booking 40 bị đổi thành %q", s.bookings[40].Status)
		}
		if err := s.Cancel(token, 999); !errors.Is(err, ErrNotFound) || len(s.bookings) != 2 {
			t.Errorf("Booking không tồn tại: muốn ErrNotFound và không tạo dòng mới, nhận %v", err)
		}
	})

	t.Run("phiên hết hạn đúng sau 24 giờ", func(t *testing.T) {
		s, c := setup()
		token := s.Login(1)
		c.t = c.t.Add(TTL - time.Second)
		if err := s.Cancel(token, 40); err != nil {
			t.Fatalf("Còn 1 giây vẫn phải dùng được, nhận %v", err)
		}
		c.t = c.t.Add(time.Second)
		if err := s.Cancel(token, 40); !errors.Is(err, ErrUnauthorized) {
			t.Errorf("Đủ 24 giờ phải ErrUnauthorized, nhận %v", err)
		}
	})

	t.Run("đăng xuất một phiên rồi mọi phiên", func(t *testing.T) {
		s, _ := setup()
		phone, laptop, other := s.Login(1), s.Login(1), s.Login(2)
		s.Logout(phone)
		if err := s.Cancel(phone, 40); !errors.Is(err, ErrUnauthorized) {
			t.Errorf("Token đã đăng xuất phải bị từ chối, nhận %v", err)
		}
		if err := s.Cancel(laptop, 40); err != nil {
			t.Errorf("Đăng xuất điện thoại không được đá laptop, nhận %v", err)
		}
		tablet := s.Login(1)
		s.LogoutAll(1)
		for _, tok := range []string{laptop, tablet} {
			if err := s.Cancel(tok, 40); !errors.Is(err, ErrUnauthorized) {
				t.Errorf("Sau LogoutAll mọi phiên của user 1 phải chết, nhận %v", err)
			}
		}
		if err := s.Cancel(other, 41); err != nil {
			t.Errorf("Phiên của user 2 phải còn, nhận %v", err)
		}
	})
}
