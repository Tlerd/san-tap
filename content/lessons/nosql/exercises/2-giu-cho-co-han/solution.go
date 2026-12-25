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

func (s *Store) live(slot string) (item, bool) {
	it, ok := s.items[slot]
	return it, ok && s.now().Before(it.expiresAt)
}

func (s *Store) Hold(slot, owner string, ttl time.Duration) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if it, ok := s.live(slot); ok && it.owner != owner {
		return false
	}
	s.items[slot] = item{owner, s.now().Add(ttl)}
	return true
}

func (s *Store) Owner(slot string) (string, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	it, ok := s.live(slot)
	if !ok {
		return "", false
	}
	return it.owner, true
}

func (s *Store) Sweep() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	n := 0
	for slot := range s.items {
		if _, ok := s.live(slot); !ok {
			delete(s.items, slot)
			n++
		}
	}
	return n
}

func (s *Store) Len() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return len(s.items)
}
