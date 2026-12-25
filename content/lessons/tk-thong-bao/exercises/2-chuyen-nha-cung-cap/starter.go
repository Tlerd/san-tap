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
	for _, p := range s.Providers {
		if p(to, body) == nil {
			return "sent"
		}
	}
	return "retry"
}
