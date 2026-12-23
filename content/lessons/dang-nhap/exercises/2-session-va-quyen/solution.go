package exercise

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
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

func key(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func (s *Service) Login(userID int) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	token := rand.Text()
	s.sessions[key(token)] = session{userID: userID, expires: s.now().Add(TTL)}
	return token
}

func (s *Service) Logout(token string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.sessions, key(token))
}

func (s *Service) LogoutAll(userID int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for k, v := range s.sessions {
		if v.userID == userID {
			delete(s.sessions, k)
		}
	}
}

func (s *Service) Cancel(token string, bookingID int) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	ses, ok := s.sessions[key(token)]
	if !ok || !s.now().Before(ses.expires) {
		return ErrUnauthorized
	}
	b, ok := s.bookings[bookingID]
	if !ok || b.Owner != ses.userID {
		return ErrNotFound
	}
	b.Status = "CANCELLED"
	s.bookings[bookingID] = b
	return nil
}
