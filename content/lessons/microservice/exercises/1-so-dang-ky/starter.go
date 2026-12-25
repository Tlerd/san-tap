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
	var all []string
	for addr := range r.seen[service] {
		all = append(all, addr)
	}
	if len(all) == 0 {
		return "", false
	}
	slices.Sort(all)
	return all[0], true
}
