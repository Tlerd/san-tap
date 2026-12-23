package exercise

import (
	"crypto/rand"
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
}

func NewApp(store Store, now func() time.Time) *App {
	return &App{store: store, now: now}
}

func (a *App) Login(userID string) string {
	token := rand.Text()
	a.store.Put(token, Session{UserID: userID, ExpiresAt: a.now().Add(TTL)})
	return token
}

func (a *App) Who(token string) (string, bool) {
	s, ok := a.store.Get(token)
	if !ok || !a.now().Before(s.ExpiresAt) {
		return "", false
	}
	return s.UserID, true
}

func (a *App) Logout(token string) {
	a.store.Delete(token)
}
