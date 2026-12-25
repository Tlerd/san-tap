package exercise

import (
	"errors"
	"testing"
)

func session() *Session {
	return &Session{
		UserID: 7,
		Tools: map[string]Tool{
			"xem_don":   {ReturnsUserText: true},
			"gio_trong": {},
			"gui_thu":   {SendsOut: true},
			"huy_don":   {Irreversible: true},
			"hoan_het":  {Irreversible: true},
		},
		Granted:    map[string]bool{"xem_don": true, "gio_trong": true, "gui_thu": true, "huy_don": true},
		OrderOwner: map[int]int{12: 7, 13: 8},
		Approved:   map[Call]bool{},
	}
}

func want(t *testing.T, s *Session, c Call, err error) {
	t.Helper()
	if got := s.Allow(c); !errors.Is(got, err) {
		t.Errorf("Allow(%+v) = %v, muốn %v", c, got, err)
	}
}

func TestGate(t *testing.T) {
	t.Run("mặc định từ chối", func(t *testing.T) {
		s := session()
		want(t, s, Call{Tool: "xoa_db"}, ErrDenied)
		want(t, s, Call{Tool: "hoan_het"}, ErrDenied)
		want(t, s, Call{Tool: "gio_trong"}, nil)
	})
	t.Run("chỉ đụng đơn của mình", func(t *testing.T) {
		s := session()
		want(t, s, Call{Tool: "xem_don", OrderID: 12}, nil)
		want(t, s, Call{Tool: "xem_don", OrderID: 13}, ErrDenied)
		want(t, s, Call{Tool: "xem_don", OrderID: 99}, ErrDenied)
		s.UserID = 0
		want(t, s, Call{Tool: "xem_don", OrderID: 99}, ErrDenied)
	})
	t.Run("đọc nội dung lạ thì gửi ra ngoài phải duyệt", func(t *testing.T) {
		s := session()
		mail := Call{Tool: "gui_thu", To: "khach@example.com"}
		want(t, s, mail, nil)
		s.Observe("xem_don")
		s.Observe("gio_trong")
		want(t, s, mail, ErrNeedApproval)
		want(t, s, Call{Tool: "gio_trong"}, nil)
	})
	t.Run("duyệt đúng lời gọi đó thôi", func(t *testing.T) {
		s := session()
		s.Observe("xem_don")
		mail := Call{Tool: "gui_thu", To: "khach@example.com"}
		s.Approved[mail] = true
		want(t, s, mail, nil)
		want(t, s, Call{Tool: "gui_thu", To: "la@example.com"}, ErrNeedApproval)
	})
	t.Run("việc không đảo ngược luôn cần duyệt", func(t *testing.T) {
		s := session()
		c := Call{Tool: "huy_don", OrderID: 12}
		want(t, s, c, ErrNeedApproval)
		s.Approved[c] = true
		want(t, s, c, nil)
		s.Approved[Call{Tool: "huy_don", OrderID: 13}] = true
		want(t, s, Call{Tool: "huy_don", OrderID: 13}, ErrDenied)
	})
}
