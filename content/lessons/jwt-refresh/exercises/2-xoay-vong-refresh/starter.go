package exercise

import (
	"crypto/rand"
	"errors"
	"time"
)

var ErrGrant = errors.New("invalid_grant")

type Store struct {
	Now    func() time.Time
	TTL    time.Duration
	Tokens map[string]int // khóa: hash của token
}

func (s *Store) Issue(userID int) string {
	t := rand.Text()
	if s.Tokens == nil {
		s.Tokens = map[string]int{}
	}
	s.Tokens[t] = userID
	return t
}

// Rotate hiện trả lại đúng token cũ, mãi mãi.
func (s *Store) Rotate(token string) (int, string, error) {
	id, ok := s.Tokens[token]
	if !ok {
		return 0, "", ErrGrant
	}
	return id, token, nil
}
