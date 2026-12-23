package exercise

import (
	"database/sql"
	"errors"
	"fmt"
)

var ErrNotFound = errors.New("không tìm thấy booking")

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
	if errors.Is(err, sql.ErrNoRows) {
		return Booking{}, ErrNotFound
	}
	if err != nil {
		return Booking{}, fmt.Errorf("đọc booking %d: %w", id, err)
	}
	return b, nil
}

func StatusFor(repo BookingRepo, id int) int {
	_, err := repo.Get(id)
	switch {
	case err == nil:
		return 200
	case errors.Is(err, ErrNotFound):
		return 404
	default:
		return 503
	}
}
