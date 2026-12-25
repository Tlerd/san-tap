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

// Allow hiện cho chạy mọi công cụ đã biết.
func (s *Session) Allow(c Call) error {
	if _, ok := s.Tools[c.Tool]; !ok {
		return ErrDenied
	}
	return nil
}

func (s *Session) Observe(name string) {}
