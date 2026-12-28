package exercise

import (
	"errors"
	"sync"
)

var (
	ErrFull   = errors.New("hộp thư đầy")
	ErrClosed = errors.New("hộp thư đã đóng")
)

type Mailbox struct {
	mu     sync.Mutex
	closed bool
	ch     chan string
}

func NewMailbox(size int) *Mailbox {
	return &Mailbox{ch: make(chan string, size)}
}

func (m *Mailbox) Send(msg string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.closed {
		return ErrClosed
	}
	select {
	case m.ch <- msg:
		return nil
	default:
		return ErrFull
	}
}

func (m *Mailbox) Messages() <-chan string { return m.ch }

func (m *Mailbox) Close() {
	m.mu.Lock()
	defer m.mu.Unlock()
	if !m.closed {
		m.closed = true
		close(m.ch)
	}
}
