package exercise

import (
	"strconv"
	"time"
)

type item struct {
	val string
	ttl time.Duration
}

type Store struct {
	max  int
	now  func() time.Time
	data map[string]item
}

func NewStore(maxKeys int, now func() time.Time) *Store {
	return &Store{max: maxKeys, now: now, data: map[string]item{}}
}

// Kho này chưa hết hạn và chưa đuổi ai.
func (s *Store) Set(key, val string, ttl time.Duration) {
	s.data[key] = item{val, ttl}
}

func (s *Store) Get(key string) (string, bool) {
	it, ok := s.data[key]
	return it.val, ok
}

func (s *Store) Incr(key string) (int, error) {
	n := 0
	if it, ok := s.data[key]; ok {
		v, err := strconv.Atoi(it.val)
		if err != nil {
			return 0, err
		}
		n = v
	}
	n++
	s.Set(key, strconv.Itoa(n), 0)
	return n, nil
}

func (s *Store) Len() int {
	return len(s.data)
}
