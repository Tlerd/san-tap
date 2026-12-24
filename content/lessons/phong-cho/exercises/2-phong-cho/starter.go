package exercise

import "time"

type Room struct {
	queue []string
}

func New(rate, maxActive int, ttl time.Duration, now time.Time) *Room {
	return &Room{}
}

func (r *Room) Join(user string) int {
	r.queue = append(r.queue, user)
	return len(r.queue)
}

func (r *Room) Admit(now time.Time) []string {
	out := r.queue
	r.queue = nil
	return out
}

func (r *Room) Release(user string) {}

func (r *Room) SoldOut() {}
