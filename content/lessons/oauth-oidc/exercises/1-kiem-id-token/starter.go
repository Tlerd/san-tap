package exercise

import (
	"errors"
	"time"
)

var (
	ErrBadToken  = errors.New("ID token không hợp lệ")
	ErrNeedsLink = errors.New("cần đăng nhập mật khẩu trước khi liên kết")
	ErrUnknown   = errors.New("chưa có tài khoản")
)

type Claims struct {
	Issuer, Subject, Email, Nonce string
	Audience                      []string
	EmailVerified                 bool
	Expires                       time.Time
}

type Config struct{ Issuer, ClientID, Nonce string }

type Link struct{ Issuer, Subject string }

type Account struct {
	ID    int
	Email string
	Links []Link
}

func CheckClaims(c Claims, cfg Config, now time.Time) error {
	return nil
}

// Resolve hiện gộp theo email: ai giả được email là vào được.
func Resolve(accounts []Account, c Claims) (int, error) {
	for _, a := range accounts {
		if a.Email == c.Email {
			return a.ID, nil
		}
	}
	return 0, ErrUnknown
}
