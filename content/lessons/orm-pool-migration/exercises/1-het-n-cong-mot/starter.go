package exercise

type Booking struct{ ID, CourtID int }

type Row struct {
	BookingID int
	Court     string
}

type Store interface {
	CourtsByID(ids []int) (map[int]string, error)
}

// Schedule đang hỏi database một lần cho mỗi đơn.
func Schedule(s Store, bookings []Booking) ([]Row, error) {
	var out []Row
	for _, b := range bookings {
		names, err := s.CourtsByID([]int{b.CourtID})
		if err != nil {
			return nil, err
		}
		out = append(out, Row{b.ID, names[b.CourtID]})
	}
	return out, nil
}
