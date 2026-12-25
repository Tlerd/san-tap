package exercise

import (
	"errors"
	"slices"
	"sync"
)

var (
	ErrConflict = errors.New("stream đã đổi từ lúc bạn đọc")
	ErrTaken    = errors.New("khung giờ này vừa có người đặt")
	ErrBusy     = errors.New("đang đông, hãy thử lại")
)

type Event struct {
	Type string // "SlotBooked" hoặc "SlotCancelled"
	Slot string // ví dụ "19:00"
	User string
}

type Store interface {
	Load(stream string) []Event
	Append(stream string, expected int, e Event) error
}

type MemStore struct {
	mu      sync.Mutex
	streams map[string][]Event
}

func NewMemStore() *MemStore {
	return &MemStore{streams: map[string][]Event{}}
}

func (s *MemStore) Load(stream string) []Event {
	s.mu.Lock()
	defer s.mu.Unlock()
	return slices.Clone(s.streams[stream])
}

func (s *MemStore) Append(stream string, expected int, e Event) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.streams[stream]) != expected {
		return ErrConflict
	}
	s.streams[stream] = append(s.streams[stream], e)
	return nil
}

func taken(events []Event, slot string) bool {
	held := false
	for _, e := range events {
		if e.Slot == slot {
			held = e.Type == "SlotBooked"
		}
	}
	return held
}

func Book(s Store, stream, slot, user string) error {
	for range 3 {
		events := s.Load(stream)
		if taken(events, slot) {
			return ErrTaken
		}
		err := s.Append(stream, len(events), Event{Type: "SlotBooked", Slot: slot, User: user})
		if !errors.Is(err, ErrConflict) {
			return err
		}
	}
	return ErrBusy
}
