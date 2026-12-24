package exercise

import (
	"errors"
	"fmt"
)

type Sender interface {
	Send(phone, text string) error
}

type SMSSender struct{ Key string }

func (*SMSSender) Send(phone, text string) error { return nil }

type LogSender struct{}

func (*LogSender) Send(phone, text string) error { return nil }

type Reminder struct {
	sender Sender
	lead   int
	sound  bool
}

func (r *Reminder) Lead() int   { return r.lead }
func (r *Reminder) Sound() bool { return r.sound }

type Option func(*Reminder)

func WithLead(minutes int) Option { return func(r *Reminder) { r.lead = minutes } }

func Silent() Option { return func(r *Reminder) { r.sound = false } }

func NewReminder(sender Sender, opts ...Option) (*Reminder, error) {
	r := &Reminder{sender: sender, lead: 120, sound: true}
	for _, o := range opts {
		o(r)
	}
	if r.sender == nil {
		return nil, errors.New("thiếu sender")
	}
	if r.lead <= 0 {
		return nil, errors.New("số phút nhắc trước phải lớn hơn 0")
	}
	return r, nil
}

func NewSender(env, key string) (Sender, error) {
	switch env {
	case "production":
		if key == "" {
			return nil, errors.New("production cần khóa SMS")
		}
		return &SMSSender{Key: key}, nil
	case "staging", "dev":
		return &LogSender{}, nil
	}
	return nil, fmt.Errorf("môi trường lạ %q", env)
}
