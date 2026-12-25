package exercise

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"slices"
	"sync"
	"time"
)

var (
	ErrInvalidRequest = errors.New("invalid_request")
	ErrInvalidGrant   = errors.New("invalid_grant")
)

type grant struct {
	clientID, redirectURI, challenge string
	expires                          time.Time
}

type Server struct {
	Redirects map[string][]string
	Now       func() time.Time

	mu    sync.Mutex
	codes map[string]grant
}

func (s *Server) Authorize(clientID, redirectURI, challenge string) (string, error) {
	if challenge == "" || !slices.Contains(s.Redirects[clientID], redirectURI) {
		return "", ErrInvalidRequest
	}
	code := rand.Text()
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.codes == nil {
		s.codes = map[string]grant{}
	}
	s.codes[code] = grant{clientID, redirectURI, challenge, s.Now().Add(time.Minute)}
	return code, nil
}

func (s *Server) Token(clientID, redirectURI, code, verifier string) (string, error) {
	s.mu.Lock()
	g, ok := s.codes[code]
	delete(s.codes, code)
	s.mu.Unlock()
	sum := sha256.Sum256([]byte(verifier))
	got := base64.RawURLEncoding.EncodeToString(sum[:])
	if !ok || !s.Now().Before(g.expires) || g.clientID != clientID || g.redirectURI != redirectURI ||
		subtle.ConstantTimeCompare([]byte(got), []byte(g.challenge)) != 1 {
		return "", ErrInvalidGrant
	}
	return rand.Text(), nil
}
