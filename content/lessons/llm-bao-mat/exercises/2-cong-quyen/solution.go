package exercise

import "errors"

var (
	ErrDenied       = errors.New("không được phép")
	ErrNeedApproval = errors.New("cần người duyệt")
)

type Tool struct {
	SendsOut        bool
	Irreversible    bool
	ReturnsUserText bool
}

type Call struct {
	Tool    string
	OrderID int
	To      string
}

type Session struct {
	UserID     int
	Tools      map[string]Tool
	Granted    map[string]bool
	OrderOwner map[int]int
	Approved   map[Call]bool

	tainted bool
}

func (s *Session) Allow(c Call) error {
	t, ok := s.Tools[c.Tool]
	if !ok || !s.Granted[c.Tool] {
		return ErrDenied
	}
	if c.OrderID != 0 {
		if owner, found := s.OrderOwner[c.OrderID]; !found || owner != s.UserID {
			return ErrDenied
		}
	}
	if (t.Irreversible || (t.SendsOut && s.tainted)) && !s.Approved[c] {
		return ErrNeedApproval
	}
	return nil
}

func (s *Session) Observe(name string) {
	s.tainted = s.tainted || s.Tools[name].ReturnsUserText
}
