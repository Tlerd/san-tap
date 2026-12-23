package exercise

import (
	"errors"
	"sync"
)

var ErrNothingToUndo = errors.New("không còn gì để hoàn tác")

type Event struct{ MatchID int }

type Hub struct {
	mu   sync.Mutex
	subs []func(Event)
}

func (h *Hub) Subscribe(fn func(Event)) (unsubscribe func()) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.subs = append(h.subs, fn)
	return func() {}
}

func (h *Hub) Publish(e Event) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for _, fn := range h.subs {
		fn(e)
	}
}

func (h *Hub) Len() int {
	h.mu.Lock()
	defer h.mu.Unlock()
	return len(h.subs)
}

type Command interface {
	Do() error
	Undo() error
}

type History struct {
	done []Command
}

func (h *History) Run(cmd Command) error {
	h.done = append(h.done, cmd)
	return cmd.Do()
}

func (h *History) Undo() error {
	return nil
}
