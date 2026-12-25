package exercise

import "errors"

var (
	ErrTemporary = errors.New("tạm thời")
	ErrPermanent = errors.New("vĩnh viễn")
)

type Provider func(to, body string) error

type Sender struct {
	Providers []Provider
	blocked   map[string]bool
}

// Send trả "sent", "suppressed", "unknown" hoặc "retry".
func (s *Sender) Send(to, body string) string {
	if s.blocked[to] {
		return "suppressed"
	}
	for _, p := range s.Providers {
		err := p(to, body)
		switch {
		case err == nil:
			return "sent"
		case errors.Is(err, ErrPermanent):
			if s.blocked == nil {
				s.blocked = map[string]bool{}
			}
			s.blocked[to] = true
			return "suppressed"
		case errors.Is(err, ErrTemporary):
			continue
		default:
			return "unknown"
		}
	}
	return "retry"
}
