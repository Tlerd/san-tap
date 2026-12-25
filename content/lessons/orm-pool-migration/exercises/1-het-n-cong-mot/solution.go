package exercise

import (
	"maps"
	"slices"
)

type Booking struct{ ID, CourtID int }

type Row struct {
	BookingID int
	Court     string
}

type Store interface {
	CourtsByID(ids []int) (map[int]string, error)
}

func Schedule(s Store, bookings []Booking) ([]Row, error) {
	ids := make([]int, len(bookings))
	for i, b := range bookings {
		ids[i] = b.CourtID
	}
	slices.Sort(ids)
	ids = slices.Compact(ids)

	names := map[int]string{}
	for chunk := range slices.Chunk(ids, 100) {
		found, err := s.CourtsByID(chunk)
		if err != nil {
			return nil, err
		}
		maps.Copy(names, found)
	}

	out := make([]Row, len(bookings))
	for i, b := range bookings {
		name, ok := names[b.CourtID]
		if !ok {
			name = "(không rõ)"
		}
		out[i] = Row{b.ID, name}
	}
	return out, nil
}
