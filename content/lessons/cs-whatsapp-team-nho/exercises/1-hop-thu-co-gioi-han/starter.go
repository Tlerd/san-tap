package exercise

import "errors"

var (
	ErrFull   = errors.New("hộp thư đầy")
	ErrClosed = errors.New("hộp thư đã đóng")
)

type Mailbox struct {
	ch chan string
}

func NewMailbox(size int) *Mailbox {
	return &Mailbox{ch: make(chan string, size)}
}

func (m *Mailbox) Send(msg string) error {
	m.ch <- msg // TODO: đầy thì kẹt, đóng thì panic
	return nil
}

func (m *Mailbox) Messages() <-chan string { return m.ch }

func (m *Mailbox) Close() {
	close(m.ch)
}
