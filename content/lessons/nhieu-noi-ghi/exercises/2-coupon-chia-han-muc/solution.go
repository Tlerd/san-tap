package exercise

import (
	"errors"
	"fmt"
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
	mu     sync.Mutex
	name   string
	limit  int // trần của cả hệ
	quota  int // phần của nơi này
	used   Counts
	orders map[string]bool
	seen   map[string]bool
	seq    int
}

func NewSite(name string, limit, quota int) *Site {
	return &Site{name: name, limit: limit, quota: quota, used: Counts{}, orders: map[string]bool{}, seen: map[string]bool{}}
}

func (s *Site) Redeem(orderID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.orders[orderID] {
		return nil
	}
	if s.used[s.name] >= s.quota {
		return ErrSoldOut
	}
	s.used[s.name]++
	s.orders[orderID] = true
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
		s.used[k] = max(s.used[k], v)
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
	s.mu.Lock()
	defer s.mu.Unlock()
	if n <= 0 || n > s.quota-s.used[s.name] {
		return Grant{}, ErrSoldOut
	}
	s.quota -= n
	s.seq++
	return Grant{From: s.name, To: to, Seq: s.seq, N: n}, nil
}

func (s *Site) Receive(g Grant) {
	s.mu.Lock()
	defer s.mu.Unlock()
	key := fmt.Sprint(g.From, "/", g.Seq)
	if g.To != s.name || s.seen[key] {
		return
	}
	s.seen[key] = true
	s.quota += g.N
}
