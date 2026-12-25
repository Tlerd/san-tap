package exercise

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"sync"
	"time"
)

const Sent = "Nếu số này có tài khoản, bạn sẽ nhận được tin nhắn."

var ErrInvalidToken = errors.New("liên kết không còn dùng được")

const ttl = 15 * time.Minute

type Entry struct {
	UserID  int
	Expires time.Time
}

type Service struct {
	Users       map[string]int
	Tokens      map[string]Entry // khóa: SHA-256 hex của token
	Now         func() time.Time
	Send        func(phone, token string)
	SetPassword func(userID int, password string)
	EndSessions func(userID int)

	mu sync.Mutex
}

func key(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func (s *Service) Request(phone string) string {
	id, ok := s.Users[phone]
	if !ok {
		return Sent
	}
	token := rand.Text()
	s.mu.Lock()
	for k, e := range s.Tokens {
		if e.UserID == id {
			delete(s.Tokens, k)
		}
	}
	s.Tokens[key(token)] = Entry{UserID: id, Expires: s.Now().Add(ttl)}
	s.mu.Unlock()
	s.Send(phone, token)
	return Sent
}

func (s *Service) Reset(token, newPassword string) error {
	s.mu.Lock()
	e, ok := s.Tokens[key(token)]
	if ok {
		delete(s.Tokens, key(token))
	}
	s.mu.Unlock()
	if !ok || !s.Now().Before(e.Expires) {
		return ErrInvalidToken
	}
	s.SetPassword(e.UserID, newPassword)
	s.EndSessions(e.UserID)
	return nil
}
