package exercise

import (
	"encoding/json"
	"errors"
)

var (
	ErrNotFound = errors.New("không tìm thấy")
	ErrBadInput = errors.New("dữ liệu không hợp lệ")
)

type Booking struct {
	ID           int    `json:"id"`
	OwnerID      int    `json:"ownerId"`
	Price        int    `json:"price"`
	Status       string `json:"status"`
	Note         string `json:"note"`
	InternalNote string `json:"internalNote"`
}

type Service struct {
	Bookings map[int]*Booking
}

type View = Booking

func (s *Service) Get(user, id int) (View, error) {
	b, ok := s.Bookings[id]
	if !ok {
		return View{}, ErrNotFound
	}
	return *b, nil
}

func (s *Service) Update(user, id int, body []byte) (View, error) {
	b, ok := s.Bookings[id]
	if !ok {
		return View{}, ErrNotFound
	}
	if err := json.Unmarshal(body, b); err != nil {
		return View{}, ErrBadInput
	}
	return *b, nil
}
