package exercise

type Event struct {
	ID   int
	Data string
}

type Hub struct {
	next int
	subs []chan Event
}

func NewHub(keep, buffer int) *Hub {
	return &Hub{}
}

// Bản ngây thơ: không lưu, không phát bù.
func (h *Hub) Publish(data string) Event {
	h.next++
	e := Event{ID: h.next, Data: data}
	for _, ch := range h.subs {
		select {
		case ch <- e:
		default:
		}
	}
	return e
}

func (h *Hub) Subscribe(lastID int) (<-chan Event, bool, func()) {
	ch := make(chan Event, 8)
	h.subs = append(h.subs, ch)
	return ch, false, func() {}
}
