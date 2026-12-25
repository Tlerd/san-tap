package exercise

import (
	"errors"
	"sync"
	"time"
)

var (
	ErrTaken  = errors.New("khung giờ đã có người giữ")
	ErrLimit  = errors.New("bạn đang giữ quá nhiều chỗ")
	ErrNoHold = errors.New("không có lượt giữ")
)

type hold struct {
	user      string
	expires   time.Time
	confirmed bool
}

type Book struct {
	Max   int
	TTL   time.Duration
	mu    sync.Mutex
	holds map[string]hold
}

func (b *Book) Hold(user, slot string, now time.Time) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	if h, ok := b.holds[slot]; ok && (h.confirmed || now.Before(h.expires)) {
		return ErrTaken
	}
	active := 0
	for _, h := range b.holds {
		if h.user == user && !h.confirmed && now.Before(h.expires) {
			active++
		}
	}
	if active >= b.Max {
		return ErrLimit
	}
	if b.holds == nil {
		b.holds = map[string]hold{}
	}
	b.holds[slot] = hold{user: user, expires: now.Add(b.TTL)}
	return nil
}

func (b *Book) Confirm(user, slot string, now time.Time) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	h, ok := b.holds[slot]
	if !ok || h.user != user || h.confirmed || !now.Before(h.expires) {
		return ErrNoHold
	}
	h.confirmed = true
	b.holds[slot] = h
	return nil
}
