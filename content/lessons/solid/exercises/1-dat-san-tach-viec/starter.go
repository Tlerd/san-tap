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
	// TODO
	return nil
}

func (m *MemoryStore) Find(id string) (Booking, bool) {
	// TODO
	return Booking{}, false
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
	// TODO
	return Receipt{}, nil
}
