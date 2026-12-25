package exercise

import (
	"strconv"
	"time"
)

type item struct {
	val     string
	expires time.Time
	used    int
}

type Store struct {
	max   int
	now   func() time.Time
	clock int
	data  map[string]item
}

func NewStore(maxKeys int, now func() time.Time) *Store {
	return &Store{max: maxKeys, now: now, data: map[string]item{}}
}

func (s *Store) expired(it item) bool {
	return !it.expires.IsZero() && !s.now().Before(it.expires)
}

func (s *Store) live(key string) (item, bool) {
	it, ok := s.data[key]
	if ok && s.expired(it) {
		delete(s.data, key)
		return item{}, false
	}
	return it, ok
}

func (s *Store) purge() {
	for k, it := range s.data {
		if s.expired(it) {
			delete(s.data, k)
		}
	}
}

func (s *Store) put(key string, it item) {
	if _, ok := s.live(key); !ok && len(s.data) >= s.max {
		s.purge()
		if len(s.data) >= s.max {
			victim, oldest := "", s.clock+1
			for k, v := range s.data {
				if v.used < oldest {
					victim, oldest = k, v.used
				}
			}
			delete(s.data, victim)
		}
	}
	s.clock++
	it.used = s.clock
	s.data[key] = it
}

func (s *Store) Set(key, val string, ttl time.Duration) {
	it := item{val: val}
	if ttl > 0 {
		it.expires = s.now().Add(ttl)
	}
	s.put(key, it)
}

func (s *Store) Get(key string) (string, bool) {
	it, ok := s.live(key)
	if !ok {
		return "", false
	}
	s.put(key, it)
	return it.val, true
}

func (s *Store) Incr(key string) (int, error) {
	it, ok := s.live(key)
	n := 0
	if ok {
		v, err := strconv.Atoi(it.val)
		if err != nil {
			return 0, err
		}
		n = v
	}
	n++
	it.val = strconv.Itoa(n)
	s.put(key, it)
	return n, nil
}

func (s *Store) Len() int {
	s.purge()
	return len(s.data)
}
