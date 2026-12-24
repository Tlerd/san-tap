package exercise

import (
	"cmp"
	"slices"
	"time"
)

type Event struct {
	BookingID     int
	Service, Step string
	Lamport       uint64
	At            time.Time // giờ của máy ghi, chỉ để hiển thị
}

type Tx interface {
	Clock(bookingID int) uint64 // số đang lưu, chưa có thì 0
	SetClock(bookingID int, v uint64)
	Append(e Event) error
}

type DB interface {
	InTx(fn func(Tx) error) error // fn trả lỗi thì rollback
}

type Service struct {
	Name string
	DB   DB
	Now  func() time.Time
}

func NewService(name string, db DB, now func() time.Time) *Service {
	return &Service{Name: name, DB: db, Now: now}
}

func (s *Service) Record(bookingID int, step string, received uint64) (Event, error) {
	var e Event
	err := s.DB.InTx(func(tx Tx) error {
		next := max(tx.Clock(bookingID), received) + 1
		tx.SetClock(bookingID, next)
		e = Event{BookingID: bookingID, Service: s.Name, Step: step, Lamport: next, At: s.Now()}
		return tx.Append(e)
	})
	if err != nil {
		return Event{}, err
	}
	return e, nil
}

func History(events []Event) []Event {
	out := slices.Clone(events)
	slices.SortFunc(out, func(a, b Event) int {
		return cmp.Or(cmp.Compare(a.Lamport, b.Lamport), cmp.Compare(a.Service, b.Service))
	})
	return out
}
