package exercise

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"sync"
	"time"
)

var ErrGrant = errors.New("invalid_grant")

type record struct {
	userID, family int
	expires        time.Time
	used           bool
}

type Store struct {
	Now    func() time.Time
	TTL    time.Duration
	Tokens map[string]*record // khóa: hash của token

	mu      sync.Mutex
	revoked map[int]bool
	next    int
}

func key(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func (s *Store) add(userID, family int) string {
	t := rand.Text()
	if s.Tokens == nil {
		s.Tokens = map[string]*record{}
		s.revoked = map[int]bool{}
	}
	s.Tokens[key(t)] = &record{userID: userID, family: family, expires: s.Now().Add(s.TTL)}
	return t
}

func (s *Store) Issue(userID int) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.next++
	return s.add(userID, s.next)
}

func (s *Store) Rotate(token string) (int, string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	r := s.Tokens[key(token)]
	if r == nil || s.revoked[r.family] || !s.Now().Before(r.expires) {
		return 0, "", ErrGrant
	}
	if r.used {
		s.revoked[r.family] = true
		return 0, "", ErrGrant
	}
	r.used = true
	return r.userID, s.add(r.userID, r.family), nil
}
