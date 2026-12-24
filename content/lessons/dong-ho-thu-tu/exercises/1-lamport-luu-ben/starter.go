package exercise

import (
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

	clocks map[int]uint64 // bộ đếm trong bộ nhớ
}

func NewService(name string, db DB, now func() time.Time) *Service {
	return &Service{Name: name, DB: db, Now: now, clocks: map[int]uint64{}}
}

// Bản hiện tại: đếm trong bộ nhớ, bỏ qua số nhận được.
func (s *Service) Record(bookingID int, step string, received uint64) (Event, error) {
	s.clocks[bookingID]++
	e := Event{BookingID: bookingID, Service: s.Name, Step: step, Lamport: s.clocks[bookingID], At: s.Now()}
	err := s.DB.InTx(func(tx Tx) error { return tx.Append(e) })
	return e, err
}

// Bản hiện tại: xếp theo giờ của từng máy.
func History(events []Event) []Event {
	out := slices.Clone(events)
	slices.SortFunc(out, func(a, b Event) int { return a.At.Compare(b.At) })
	return out
}
