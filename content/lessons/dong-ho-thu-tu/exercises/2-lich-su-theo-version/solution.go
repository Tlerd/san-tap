package exercise

import (
	"slices"
	"time"
)

type Event struct {
	BookingID, Version int
	Status             string
	At                 time.Time // giờ của máy gửi, có thể sai
}

type booking struct {
	history []string
	pending map[int]string
}

type View struct {
	bookings map[int]*booking
}

func NewView() *View { return &View{bookings: map[int]*booking{}} }

func (v *View) Apply(e Event) {
	b := v.bookings[e.BookingID]
	if b == nil {
		b = &booking{pending: map[int]string{}}
		v.bookings[e.BookingID] = b
	}
	if e.Version <= len(b.history) {
		return
	}
	b.pending[e.Version] = e.Status
	for {
		next := len(b.history) + 1
		status, ok := b.pending[next]
		if !ok {
			return
		}
		delete(b.pending, next)
		b.history = append(b.history, status)
	}
}

func (v *View) History(id int) []string {
	if b := v.bookings[id]; b != nil {
		return slices.Clone(b.history)
	}
	return nil
}

func (v *View) Status(id int) string {
	h := v.History(id)
	if len(h) == 0 {
		return ""
	}
	return h[len(h)-1]
}

func (v *View) Missing() map[int]int {
	out := map[int]int{}
	for id, b := range v.bookings {
		if len(b.pending) > 0 {
			out[id] = len(b.history) + 1
		}
	}
	return out
}
