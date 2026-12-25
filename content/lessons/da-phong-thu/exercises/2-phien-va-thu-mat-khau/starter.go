package exercise

import (
	"errors"
	"strconv"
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

func (a *Auth) Login(phone, password string) (string, error) {
	user, ok := a.Check(phone, password)
	if !ok {
		return "", ErrBadLogin
	}
	a.counter++
	token := strconv.Itoa(a.counter)
	a.sessions[token] = session{user: user}
	return token, nil
}

func (a *Auth) User(token string) (int, bool) {
	s, ok := a.sessions[token]
	return s.user, ok
}

func (a *Auth) Logout(token string) {}
