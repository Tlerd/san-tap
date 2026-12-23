package exercise

import (
	"errors"
	"sync"
	"time"
)

var ErrStale = errors.New("token đã cũ")

type Store struct {
	now      func() time.Time
	mu       sync.Mutex
	token    int64
	expires  time.Time
	invoices map[int]int64 // orderID -> token đã ghi
}

func NewStore(now func() time.Time) *Store {
	return &Store{now: now, invoices: map[int]int64{}}
}

func (s *Store) Claim(worker string, ttl time.Duration) (int64, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.now().Before(s.expires) {
		return 0, false
	}
	s.token++
	s.expires = s.now().Add(ttl)
	return s.token, true
}

func (s *Store) Renew(token int64, ttl time.Duration) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if token != s.token || !s.now().Before(s.expires) {
		return ErrStale
	}
	s.expires = s.now().Add(ttl)
	return nil
}

func (s *Store) Write(token int64, orderIDs []int) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if token != s.token {
		return ErrStale
	}
	for _, id := range orderIDs {
		if _, ok := s.invoices[id]; !ok {
			s.invoices[id] = token
		}
	}
	return nil
}
