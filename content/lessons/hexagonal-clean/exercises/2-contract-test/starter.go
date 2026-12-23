package exercise

import "errors"

var (
	ErrTaken   = errors.New("khung giờ đã có người đặt")
	ErrBadTime = errors.New("giờ kết thúc phải sau giờ bắt đầu")
	ErrTooLate = errors.New("phải đặt trước ít nhất 60 phút")
)

// Start và End tính bằng phút.
type Booking struct {
	ID, CourtID, Start, End int
}

// Repo là port do lõi khai báo.
type Repo interface {
	Add(b Booking) (Booking, error)
	ByCourt(courtID int) ([]Booking, error)
}

type MemoryRepo struct {
	rows []Booking
}

func NewMemoryRepo() *MemoryRepo { return &MemoryRepo{} }

func (r *MemoryRepo) Add(b Booking) (Booking, error) {
	b.ID = len(r.rows) + 1
	r.rows = append(r.rows, b)
	return b, nil
}

func (r *MemoryRepo) ByCourt(courtID int) ([]Booking, error) {
	return r.rows, nil
}

type BookCourt struct {
	Repo Repo
	Now  func() int
}

func (u BookCourt) Run(courtID, start, end int) (Booking, error) {
	return u.Repo.Add(Booking{CourtID: courtID, Start: start, End: end})
}
