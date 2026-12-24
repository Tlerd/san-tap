package exercise

import (
	"errors"
	"maps"
	"sync"
)

var ErrSoldOut = errors.New("nơi này đã hết lượt")

type Counts map[string]int // nơi -> số lượt nơi đó đã nhận

type Grant struct {
	From, To string
	Seq, N   int
}

type Site struct {
	mu    sync.Mutex
	name  string
	limit int // trần của cả hệ
	quota int // phần của nơi này
	used  Counts
}

func NewSite(name string, limit, quota int) *Site {
	return &Site{name: name, limit: limit, quota: quota, used: Counts{}}
}

// Bản hiện tại: kiểm tra tổng đã biết với trần chung.
func (s *Site) Redeem(orderID string) error {
	if s.Total() >= s.limit {
		return ErrSoldOut
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.used[s.name]++
	return nil
}

func (s *Site) Counts() Counts {
	s.mu.Lock()
	defer s.mu.Unlock()
	return maps.Clone(s.used)
}

func (s *Site) Merge(c Counts) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for k, v := range c {
		s.used[k] += v
	}
}

func (s *Site) Total() (n int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, v := range s.used {
		n += v
	}
	return n
}

func (s *Site) Give(to string, n int) (Grant, error) {
	return Grant{From: s.name, To: to, N: n}, nil
}

func (s *Site) Receive(g Grant) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.quota += g.N
}
