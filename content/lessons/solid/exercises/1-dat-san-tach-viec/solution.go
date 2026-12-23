package exercise

import "errors"

var ErrDuplicate = errors.New("mã đơn đã tồn tại")

type Booking struct {
	ID           string
	Court, Hours int
	Total        int
}

type Saver interface {
	Save(b Booking) error
}

type Notifier interface {
	Notify(b Booking) error
}

type Rule interface {
	Apply(total int, b Booking) int
}

type Receipt struct {
	Booking Booking
	Failed  int // số kênh báo tin bị lỗi
}

type MemoryStore struct {
	byID map[string]Booking
}

func (m *MemoryStore) Save(b Booking) error {
	if _, ok := m.byID[b.ID]; ok {
		return ErrDuplicate
	}
	if m.byID == nil {
		m.byID = map[string]Booking{}
	}
	m.byID[b.ID] = b
	return nil
}

func (m *MemoryStore) Find(id string) (Booking, bool) {
	b, ok := m.byID[id]
	return b, ok
}

type Service struct {
	store     Saver
	perHour   int
	rules     []Rule
	notifiers []Notifier
}

func NewService(store Saver, perHour int, rules []Rule, notifiers ...Notifier) *Service {
	return &Service{store: store, perHour: perHour, rules: rules, notifiers: notifiers}
}

func (s *Service) Book(b Booking) (Receipt, error) {
	b.Total = b.Hours * s.perHour
	for _, r := range s.rules {
		b.Total = r.Apply(b.Total, b)
	}
	if err := s.store.Save(b); err != nil {
		return Receipt{}, err
	}
	failed := 0
	for _, n := range s.notifiers {
		if err := n.Notify(b); err != nil {
			failed++
		}
	}
	return Receipt{Booking: b, Failed: failed}, nil
}
