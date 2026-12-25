package exercise

import (
	"errors"
	"time"
)

const Sent = "Nếu số này có tài khoản, bạn sẽ nhận được tin nhắn."

var ErrInvalidToken = errors.New("liên kết không còn dùng được")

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
}

// Request hiện lộ số chưa đăng ký và gửi token đoán được.
func (s *Service) Request(phone string) string {
	id, ok := s.Users[phone]
	if !ok {
		return "Không tìm thấy số điện thoại"
	}
	token := "reset-" + phone
	s.Tokens[token] = Entry{UserID: id}
	s.Send(phone, token)
	return Sent
}

func (s *Service) Reset(token, newPassword string) error {
	e, ok := s.Tokens[token]
	if !ok {
		return ErrInvalidToken
	}
	s.SetPassword(e.UserID, newPassword)
	return nil
}
