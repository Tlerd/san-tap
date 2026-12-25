package exercise

import "sync"

type Event struct {
	ID   int
	Data string
}

type Hub struct {
	mu      sync.Mutex
	keep    int
	buffer  int
	next    int
	history []Event
	subs    map[chan Event]bool
}

func NewHub(keep, buffer int) *Hub {
	return &Hub{keep: keep, buffer: buffer, subs: map[chan Event]bool{}}
}

func (h *Hub) Publish(data string) Event {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.next++
	e := Event{ID: h.next, Data: data}
	h.history = append(h.history, e)
	if len(h.history) > h.keep {
		h.history = h.history[1:]
	}
	for ch := range h.subs {
		select {
		case ch <- e:
		default:
			delete(h.subs, ch)
			close(ch)
		}
	}
	return e
}

func (h *Hub) Subscribe(lastID int) (<-chan Event, bool, func()) {
	h.mu.Lock()
	defer h.mu.Unlock()
	var missed []Event
	gap := false
	if lastID > 0 && len(h.history) > 0 {
		if lastID < h.history[0].ID-1 {
			gap = true
		} else {
			for _, e := range h.history {
				if e.ID > lastID {
					missed = append(missed, e)
				}
			}
		}
	}
	ch := make(chan Event, len(missed)+h.buffer)
	for _, e := range missed {
		ch <- e
	}
	h.subs[ch] = true
	return ch, gap, func() {
		h.mu.Lock()
		defer h.mu.Unlock()
		if h.subs[ch] {
			delete(h.subs, ch)
			close(ch)
		}
	}
}
