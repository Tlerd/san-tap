package exercise

import (
	"errors"
	"fmt"
	"sync"
	"time"
)

const TTL = 24 * time.Hour

var (
	ErrUnauthorized = errors.New("cần đăng nhập")
	ErrNotFound     = errors.New("không tìm thấy booking")
)

type Booking struct {
	Owner  int
	Status string
}

type session struct {
	userID  int
	expires time.Time
}

type Service struct {
	mu       sync.Mutex
	now      func() time.Time
	sessions map[string]session
	bookings map[int]Booking
}

func NewService(now func() time.Time, bookings map[int]Booking) *Service {
	return &Service{now: now, sessions: map[string]session{}, bookings: bookings}
}

// Sửa các hàm dưới đây.
func (s *Service) Login(userID int) string {
	token := fmt.Sprintf("user-%d", userID)
	s.sessions[token] = session{userID: userID}
	return token
}

func (s *Service) Logout(token string) {}

func (s *Service) LogoutAll(userID int) {}

func (s *Service) Cancel(token string, bookingID int) error {
	if _, ok := s.sessions[token]; !ok {
		return ErrUnauthorized
	}
	b := s.bookings[bookingID]
	b.Status = "CANCELLED"
	s.bookings[bookingID] = b
	return nil
}
