package exercise

import (
	"errors"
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
	s.Waits[token] = &Wait{Token: token, BookingID: bookingID, ExpiresAt: now.Add(ttl), Status: "waiting"}
	return nil
}

func (s *System) Callback(token string, now time.Time) string {
	w, ok := s.Waits[token]
	if !ok {
		return "unknown"
	}
	w.Status = "resolved"
	s.Bookings[w.BookingID] = "confirmed"
	return "confirmed"
}

func (s *System) FireDue(now time.Time, limit int, release func(bookingID int) error) int {
	n := 0
	for _, w := range s.Waits {
		if !now.Before(w.ExpiresAt) {
			release(w.BookingID)
			w.Status = "expired"
			s.Bookings[w.BookingID] = "expired"
			n++
		}
	}
	return n
}
