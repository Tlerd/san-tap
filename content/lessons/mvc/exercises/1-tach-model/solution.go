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

func price(start, end int) int {
	total := 0
	for h := start; h < end; h++ {
		if h >= 17 {
			total += 200000
		} else {
			total += 120000
		}
	}
	return total
}

func (m Model) Book(court, start, hours int) (Booking, error) {
	end := start + hours
	if court < 1 || hours < 1 || hours > 3 || start < 6 || end > 22 {
		return Booking{}, ErrInvalid
	}
	if m.Store.HasOverlap(court, start, end) {
		return Booking{}, ErrTaken
	}
	return m.Store.Insert(Booking{Court: court, Start: start, End: end, Price: price(start, end)}), nil
}
