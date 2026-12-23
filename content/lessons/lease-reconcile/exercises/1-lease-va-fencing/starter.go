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

// Claim đang cấp lease cho bất kỳ ai hỏi.
func (s *Store) Claim(worker string, ttl time.Duration) (int64, bool) {
	s.expires = s.now().Add(ttl)
	return 1, true
}

func (s *Store) Renew(token int64, ttl time.Duration) error {
	s.expires = s.now().Add(ttl)
	return nil
}

func (s *Store) Write(token int64, orderIDs []int) error {
	for _, id := range orderIDs {
		s.invoices[id] = token
	}
	return nil
}
