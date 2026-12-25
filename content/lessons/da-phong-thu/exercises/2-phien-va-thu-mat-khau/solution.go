package exercise

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"slices"
	"time"
)

var (
	ErrBadLogin = errors.New("sai số điện thoại hoặc mật khẩu")
	ErrLocked   = errors.New("thử lại sau")
)

type session struct {
	user    int
	expires time.Time
}

type Auth struct {
	Check func(phone, password string) (user int, ok bool)
	Now   func() time.Time

	sessions map[string]session
	failures map[string][]time.Time
	counter  int
}

func NewAuth(check func(string, string) (int, bool), now func() time.Time) *Auth {
	return &Auth{Check: check, Now: now, sessions: map[string]session{}, failures: map[string][]time.Time{}}
}

func digest(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func (a *Auth) Login(phone, password string) (string, error) {
	now := a.Now()
	recent := slices.DeleteFunc(a.failures[phone], func(at time.Time) bool { return now.Sub(at) >= 15*time.Minute })
	a.failures[phone] = recent
	if len(recent) >= 5 {
		return "", ErrLocked
	}
	user, ok := a.Check(phone, password)
	if !ok {
		a.failures[phone] = append(recent, now)
		return "", ErrBadLogin
	}
	delete(a.failures, phone)
	token := rand.Text()
	a.sessions[digest(token)] = session{user: user, expires: now.Add(12 * time.Hour)}
	return token, nil
}

func (a *Auth) User(token string) (int, bool) {
	s, ok := a.sessions[digest(token)]
	if !ok || !a.Now().Before(s.expires) {
		return 0, false
	}
	return s.user, true
}

func (a *Auth) Logout(token string) {
	delete(a.sessions, digest(token))
}
