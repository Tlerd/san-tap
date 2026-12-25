package exercise

import (
	"sync"
	"time"
)

type item struct {
	owner     string
	expiresAt time.Time
}

type Store struct {
	mu    sync.Mutex
	items map[string]item
	now   func() time.Time
}

func NewStore(now func() time.Time) *Store {
	return &Store{items: map[string]item{}, now: now}
}

// Hold đang tin rằng item hết hạn thì TTL đã xóa rồi.
func (s *Store) Hold(slot, owner string, ttl time.Duration) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.items[slot]; ok {
		return false
	}
	s.items[slot] = item{owner, s.now().Add(ttl)}
	return true
}

func (s *Store) Owner(slot string) (string, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	it, ok := s.items[slot]
	return it.owner, ok
}

func (s *Store) Sweep() int { return 0 }

func (s *Store) Len() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return len(s.items)
}
