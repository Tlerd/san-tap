package exercise

import (
	"errors"
	"sync"
)

var ErrNoBackend = errors.New("không còn backend nào nhận việc")

type backend struct {
	id       string
	inflight int
	up       bool
	streak   int // số kết quả liên tiếp ngược với trạng thái hiện tại
}

type Balancer struct {
	mu   sync.Mutex
	list []*backend
}

func NewBalancer(ids ...string) *Balancer {
	b := &Balancer{}
	for _, id := range ids {
		b.list = append(b.list, &backend{id: id, up: true})
	}
	return b
}

func (b *Balancer) Acquire() (string, func(), error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	var best *backend
	for _, x := range b.list {
		if x.up && (best == nil || x.inflight < best.inflight) {
			best = x
		}
	}
	if best == nil {
		return "", nil, ErrNoBackend
	}
	best.inflight++
	release := sync.OnceFunc(func() {
		b.mu.Lock()
		defer b.mu.Unlock()
		best.inflight--
	})
	return best.id, release, nil
}

func (b *Balancer) Report(id string, ok bool) {
	b.mu.Lock()
	defer b.mu.Unlock()
	for _, x := range b.list {
		if x.id != id {
			continue
		}
		if ok == x.up {
			x.streak = 0
			return
		}
		x.streak++
		if x.streak >= 2 {
			x.up, x.streak = ok, 0
		}
		return
	}
}
