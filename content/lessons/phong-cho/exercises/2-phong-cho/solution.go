package exercise

import (
	"slices"
	"time"
)

type Room struct {
	rate, maxActive int
	ttl             time.Duration
	last            time.Time
	credit          float64
	queue           []string
	active          map[string]time.Time
	soldOut         bool
}

func New(rate, maxActive int, ttl time.Duration, now time.Time) *Room {
	return &Room{rate: rate, maxActive: maxActive, ttl: ttl, last: now, active: map[string]time.Time{}}
}

func (r *Room) Join(user string) int {
	if _, ok := r.active[user]; ok {
		return 0
	}
	if i := slices.Index(r.queue, user); i >= 0 {
		return i + 1
	}
	r.queue = append(r.queue, user)
	return len(r.queue)
}

func (r *Room) Admit(now time.Time) []string {
	r.credit = min(float64(r.rate), r.credit+now.Sub(r.last).Seconds()*float64(r.rate))
	r.last = now
	for user, end := range r.active {
		if !now.Before(end) {
			delete(r.active, user)
		}
	}
	var out []string
	for !r.soldOut && r.credit >= 1 && len(r.active) < r.maxActive && len(r.queue) > 0 {
		user := r.queue[0]
		r.queue = r.queue[1:]
		r.active[user] = now.Add(r.ttl)
		r.credit--
		out = append(out, user)
	}
	return out
}

func (r *Room) Release(user string) { delete(r.active, user) }

func (r *Room) SoldOut() { r.soldOut = true }
