package exercise

import (
	"strconv"
	"time"
)

const TTL = 30 * time.Minute

type Session struct {
	UserID    string
	ExpiresAt time.Time
}

// Store là kho dùng chung cho mọi bản app (database hoặc Redis).
type Store interface {
	Put(token string, s Session)
	Get(token string) (Session, bool)
	Delete(token string)
}

type App struct {
	store Store
	now   func() time.Time
	local map[string]string // chỉ bản này thấy
	n     int
}

func NewApp(store Store, now func() time.Time) *App {
	return &App{store: store, now: now, local: map[string]string{}}
}

func (a *App) Login(userID string) string {
	a.n++
	token := "t" + strconv.Itoa(a.n)
	a.local[token] = userID
	return token
}

func (a *App) Who(token string) (string, bool) {
	userID, ok := a.local[token]
	return userID, ok
}

func (a *App) Logout(token string) {
	delete(a.local, token)
}
