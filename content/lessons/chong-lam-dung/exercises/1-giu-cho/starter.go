package exercise

import (
	"errors"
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
	holds map[string]hold
}

// Hold đang giữ chỗ cho bất kỳ ai, mãi mãi. Hãy sửa.
func (b *Book) Hold(user, slot string, now time.Time) error {
	if b.holds == nil {
		b.holds = map[string]hold{}
	}
	b.holds[slot] = hold{user: user, expires: now.Add(b.TTL)}
	return nil
}

func (b *Book) Confirm(user, slot string, now time.Time) error {
	return nil
}
