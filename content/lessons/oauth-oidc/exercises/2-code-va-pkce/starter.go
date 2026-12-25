package exercise

import (
	"errors"
	"strings"
	"time"
)

var (
	ErrInvalidRequest = errors.New("invalid_request")
	ErrInvalidGrant   = errors.New("invalid_grant")
)

type Server struct {
	Redirects map[string][]string
	Now       func() time.Time
}

// Authorize hiện chấp nhận mọi địa chỉ bắt đầu giống địa chỉ đã đăng ký.
func (s *Server) Authorize(clientID, redirectURI, challenge string) (string, error) {
	for _, r := range s.Redirects[clientID] {
		if strings.HasPrefix(redirectURI, r) {
			return "code-1", nil
		}
	}
	return "", ErrInvalidRequest
}

func (s *Server) Token(clientID, redirectURI, code, verifier string) (string, error) {
	return "access-1", nil
}
