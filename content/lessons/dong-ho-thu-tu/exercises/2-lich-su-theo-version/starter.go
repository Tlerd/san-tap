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

type View struct {
	last    map[int]time.Time
	history map[int][]string
}

func NewView() *View {
	return &View{last: map[int]time.Time{}, history: map[int][]string{}}
}

// Bản hiện tại: tin có giờ mới hơn thì thắng.
func (v *View) Apply(e Event) {
	if !e.At.After(v.last[e.BookingID]) {
		return
	}
	v.last[e.BookingID] = e.At
	v.history[e.BookingID] = append(v.history[e.BookingID], e.Status)
}

func (v *View) History(id int) []string { return slices.Clone(v.history[id]) }

func (v *View) Status(id int) string {
	h := v.history[id]
	if len(h) == 0 {
		return ""
	}
	return h[len(h)-1]
}

func (v *View) Missing() map[int]int { return map[int]int{} }
