package exercise

import (
	"errors"
	"sync"
)

var ErrNothingToUndo = errors.New("không còn gì để hoàn tác")

type Event struct{ MatchID int }

type Hub struct {
	mu   sync.Mutex
	next int
	subs map[int]func(Event)
}

func (h *Hub) Subscribe(fn func(Event)) (unsubscribe func()) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.subs == nil {
		h.subs = map[int]func(Event){}
	}
	h.next++
	id := h.next
	h.subs[id] = fn
	return func() {
		h.mu.Lock()
		defer h.mu.Unlock()
		delete(h.subs, id)
	}
}

func (h *Hub) Publish(e Event) {
	h.mu.Lock()
	fns := make([]func(Event), 0, len(h.subs))
	for _, fn := range h.subs {
		fns = append(fns, fn)
	}
	h.mu.Unlock()
	for _, fn := range fns {
		call(fn, e)
	}
}

func call(fn func(Event), e Event) {
	defer func() { _ = recover() }()
	fn(e)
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
	if err := cmd.Do(); err != nil {
		return err
	}
	h.done = append(h.done, cmd)
	return nil
}

func (h *History) Undo() error {
	if len(h.done) == 0 {
		return ErrNothingToUndo
	}
	if err := h.done[len(h.done)-1].Undo(); err != nil {
		return err
	}
	h.done = h.done[:len(h.done)-1]
	return nil
}
