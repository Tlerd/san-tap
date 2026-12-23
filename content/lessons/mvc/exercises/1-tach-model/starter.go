package exercise

import "errors"

var (
	ErrInvalid = errors.New("giờ không hợp lệ")
	ErrTaken   = errors.New("sân đã có người")
)

type Booking struct{ ID, Court, Start, End, Price int }

type Store interface {
	HasOverlap(court, start, end int) bool
	Insert(b Booking) Booking // trả booking đã có ID
}

type Model struct{ Store Store }

// Viết luật ở đây.
func (m Model) Book(court, start, hours int) (Booking, error) {
	return m.Store.Insert(Booking{Court: court, Start: start, End: start + hours, Price: 120000 * hours}), nil
}
