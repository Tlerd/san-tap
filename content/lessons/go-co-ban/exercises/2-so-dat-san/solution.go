package exercise

import (
	"errors"
	"fmt"
	"maps"
	"slices"
)

var (
	ErrHour   = errors.New("giờ phải từ 0 tới 23")
	ErrBooked = errors.New("giờ này đã có người đặt")
)

// Ledger phải dùng được ngay từ zero value: var l Ledger
type Ledger struct {
	days map[int]map[int]string // sân -> giờ -> tên khách
}

func (l *Ledger) Book(court, hour int, name string) error {
	if hour < 0 || hour > 23 {
		return fmt.Errorf("giờ %d: %w", hour, ErrHour)
	}
	if holder, ok := l.days[court][hour]; ok {
		return fmt.Errorf("sân %d, %dh đang là của %s: %w", court, hour, holder, ErrBooked)
	}
	if l.days == nil {
		l.days = map[int]map[int]string{}
	}
	if l.days[court] == nil {
		l.days[court] = map[int]string{}
	}
	l.days[court][hour] = name
	return nil
}

func (l *Ledger) Cancel(court, hour int) bool {
	if _, ok := l.days[court][hour]; !ok {
		return false
	}
	delete(l.days[court], hour)
	return true
}

func (l *Ledger) Hours(court int) []int {
	return slices.Sorted(maps.Keys(l.days[court]))
}
