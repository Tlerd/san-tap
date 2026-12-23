package exercise

import "errors"

var (
	ErrHour   = errors.New("giờ phải từ 0 tới 23")
	ErrBooked = errors.New("giờ này đã có người đặt")
)

// Ledger phải dùng được ngay từ zero value: var l Ledger
type Ledger struct {
	days map[int]map[int]string // sân -> giờ -> tên khách
}

func (l *Ledger) Book(court, hour int, name string) error {
	// TODO
	return nil
}

func (l *Ledger) Cancel(court, hour int) bool {
	// TODO
	return false
}

func (l *Ledger) Hours(court int) []int {
	// TODO
	return nil
}
