package exercise

import (
	"slices"
	"sync"
	"time"
)

type Registry struct {
	ttl  time.Duration
	now  func() time.Time
	mu   sync.Mutex
	seen map[string]map[string]time.Time // service, addr, lần heartbeat cuối
	last map[string]string
}

func NewRegistry(ttl time.Duration, now func() time.Time) *Registry {
	return &Registry{ttl: ttl, now: now, seen: map[string]map[string]time.Time{}, last: map[string]string{}}
}

func (r *Registry) Heartbeat(service, addr string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.seen[service] == nil {
		r.seen[service] = map[string]time.Time{}
	}
	r.seen[service][addr] = r.now()
}

func (r *Registry) Deregister(service, addr string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	delete(r.seen[service], addr)
}

// Pick trả instance kế tiếp.
func (r *Registry) Pick(service string) (string, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	now := r.now()
	var alive []string
	for addr, at := range r.seen[service] {
		if now.Sub(at) < r.ttl {
			alive = append(alive, addr)
		}
	}
	if len(alive) == 0 {
		return "", false
	}
	slices.Sort(alive)
	next := alive[0]
	for _, a := range alive {
		if a > r.last[service] {
			next = a
			break
		}
	}
	r.last[service] = next
	return next, true
}
