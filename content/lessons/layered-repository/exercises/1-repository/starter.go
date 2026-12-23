package exercise

import (
	"database/sql"
	"errors"
)

var ErrNotFound = errors.New("không tìm thấy booking")

var _ = sql.ErrNoRows

type Booking struct {
	ID    int
	Court string
}

type BookingRepo interface {
	Get(id int) (Booking, error)
}

type Repo struct {
	Query func(id int) (Booking, error)
}

func (r Repo) Get(id int) (Booking, error) {
	b, err := r.Query(id)
	if err != nil {
		return Booking{}, ErrNotFound
	}
	return b, nil
}

func StatusFor(repo BookingRepo, id int) int {
	if _, err := repo.Get(id); err != nil {
		return 404
	}
	return 200
}
