package exercise

import (
	"bytes"
	"encoding/json"
	"errors"
	"unicode/utf8"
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

type View struct {
	ID     int    `json:"id"`
	Price  int    `json:"price"`
	Status string `json:"status"`
	Note   string `json:"note"`
}

func view(b *Booking) View { return View{b.ID, b.Price, b.Status, b.Note} }

func (s *Service) owned(user, id int) (*Booking, error) {
	b, ok := s.Bookings[id]
	if !ok || b.OwnerID != user {
		return nil, ErrNotFound
	}
	return b, nil
}

func (s *Service) Get(user, id int) (View, error) {
	b, err := s.owned(user, id)
	if err != nil {
		return View{}, err
	}
	return view(b), nil
}

func (s *Service) Update(user, id int, body []byte) (View, error) {
	b, err := s.owned(user, id)
	if err != nil {
		return View{}, err
	}
	var in struct {
		Note *string `json:"note"`
	}
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	if dec.Decode(&in) != nil || in.Note == nil || utf8.RuneCountInString(*in.Note) > 200 {
		return View{}, ErrBadInput
	}
	b.Note = *in.Note
	return view(b), nil
}
