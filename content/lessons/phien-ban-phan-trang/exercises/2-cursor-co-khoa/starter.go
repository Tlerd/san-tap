package exercise

import (
	"errors"
	"strconv"
)

var ErrBadCursor = errors.New("cursor không hợp lệ")

var secret = []byte("khoa-bi-mat-cua-server")

type Booking struct {
	ID        int
	CreatedAt int64
	Status    string
}

// ListPage đang dùng offset và chưa sắp xếp.
func ListPage(all []Booking, status, cursor string, limit int) (items []Booking, next string, err error) {
	offset := 0
	if cursor != "" {
		offset, err = strconv.Atoi(cursor)
		if err != nil {
			return nil, "", ErrBadCursor
		}
	}
	var rows []Booking
	for _, b := range all {
		if b.Status == status {
			rows = append(rows, b)
		}
	}
	if offset >= len(rows) {
		return nil, "", nil
	}
	end := min(offset+limit, len(rows))
	if end < len(rows) {
		next = strconv.Itoa(end)
	}
	return rows[offset:end], next, nil
}
