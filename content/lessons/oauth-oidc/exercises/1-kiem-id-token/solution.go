package exercise

import (
	"errors"
	"slices"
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
	ok := c.Issuer == cfg.Issuer &&
		len(c.Audience) == 1 && c.Audience[0] == cfg.ClientID &&
		now.Before(c.Expires) &&
		cfg.Nonce != "" && c.Nonce == cfg.Nonce
	if !ok {
		return ErrBadToken
	}
	return nil
}

// Resolve tìm theo issuer và sub. Email chỉ gợi ý rằng cần liên kết.
func Resolve(accounts []Account, c Claims) (int, error) {
	want := Link{c.Issuer, c.Subject}
	for _, a := range accounts {
		if slices.Contains(a.Links, want) {
			return a.ID, nil
		}
	}
	for _, a := range accounts {
		if c.EmailVerified && c.Email != "" && a.Email == c.Email {
			return 0, ErrNeedsLink
		}
	}
	return 0, ErrUnknown
}
