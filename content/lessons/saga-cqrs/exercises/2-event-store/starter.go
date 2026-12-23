package exercise

import (
	"errors"
	"slices"
	"sync"
	"time"
)

var (
	ErrConflict     = errors.New("stream đã đổi, hãy đọc lại")
	ErrInsufficient = errors.New("số dư không đủ")
)

const (
	TopUp = "TopUp"
	Spent = "Spent"
)

type Event struct {
	Type   string
	Amount int
	At     time.Time
}

type Store interface {
	Load(id string) (events []Event, version int)
	Append(id string, expected int, events ...Event) error
}

type MemStore struct {
	mu      sync.Mutex
	streams map[string][]Event
}

func NewMemStore() *MemStore { return &MemStore{streams: map[string][]Event{}} }

func (s *MemStore) Load(id string) ([]Event, int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return slices.Clone(s.streams[id]), len(s.streams[id])
}

func (s *MemStore) Append(id string, expected int, events ...Event) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.streams[id] = append(s.streams[id], events...) // chưa xem expected
	return nil
}

func BalanceAt(events []Event, t time.Time) int {
	return 0
}

func Spend(s Store, id string, amount int, at time.Time) error {
	return s.Append(id, 0, Event{Type: Spent, Amount: amount, At: at})
}
