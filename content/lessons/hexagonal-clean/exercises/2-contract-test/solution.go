package exercise

import (
	"errors"
	"sync"
)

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
	mu   sync.Mutex
	rows []Booking
}

func NewMemoryRepo() *MemoryRepo { return &MemoryRepo{} }

func (r *MemoryRepo) Add(b Booking) (Booking, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	for _, x := range r.rows {
		if x.CourtID == b.CourtID && b.Start < x.End && x.Start < b.End {
			return Booking{}, ErrTaken
		}
	}
	b.ID = len(r.rows) + 1
	r.rows = append(r.rows, b)
	return b, nil
}

func (r *MemoryRepo) ByCourt(courtID int) ([]Booking, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	var out []Booking
	for _, x := range r.rows {
		if x.CourtID == courtID {
			out = append(out, x)
		}
	}
	return out, nil
}

type BookCourt struct {
	Repo Repo
	Now  func() int
}

func (u BookCourt) Run(courtID, start, end int) (Booking, error) {
	if end <= start {
		return Booking{}, ErrBadTime
	}
	if start-u.Now() < 60 {
		return Booking{}, ErrTooLate
	}
	return u.Repo.Add(Booking{CourtID: courtID, Start: start, End: end})
}
