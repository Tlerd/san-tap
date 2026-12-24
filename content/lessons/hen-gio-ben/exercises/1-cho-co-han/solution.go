package exercise

import (
	"errors"
	"slices"
	"time"
)

var ErrNotPending = errors.New("booking không còn chờ thanh toán")

type Wait struct {
	Token     string
	BookingID int
	ExpiresAt time.Time
	Status    string // waiting, resolved, expired, cancelled
}

type System struct {
	Bookings map[int]string // id -> pending, confirmed, expired
	Waits    map[string]*Wait
}

func (s *System) Open(bookingID int, token string, now time.Time, ttl time.Duration) error {
	if s.Bookings[bookingID] != "pending" {
		return ErrNotPending
	}
	for _, w := range s.Waits {
		if w.BookingID == bookingID && w.Status == "waiting" {
			w.Status = "cancelled"
		}
	}
	s.Waits[token] = &Wait{Token: token, BookingID: bookingID, ExpiresAt: now.Add(ttl), Status: "waiting"}
	return nil
}

func (s *System) Callback(token string, now time.Time) string {
	w, ok := s.Waits[token]
	switch {
	case !ok:
		return "unknown"
	case w.Status == "resolved":
		return "duplicate"
	case w.Status == "cancelled":
		return "superseded"
	case w.Status == "expired" || !now.Before(w.ExpiresAt):
		return "late"
	}
	w.Status = "resolved"
	s.Bookings[w.BookingID] = "confirmed"
	return "confirmed"
}

func (s *System) FireDue(now time.Time, limit int, release func(bookingID int) error) int {
	var due []*Wait
	for _, w := range s.Waits {
		if w.Status == "waiting" && !now.Before(w.ExpiresAt) {
			due = append(due, w)
		}
	}
	slices.SortFunc(due, func(a, b *Wait) int { return a.ExpiresAt.Compare(b.ExpiresAt) })
	n := 0
	for _, w := range due[:min(limit, len(due))] {
		if release(w.BookingID) != nil {
			continue
		}
		w.Status = "expired"
		s.Bookings[w.BookingID] = "expired"
		n++
	}
	return n
}
