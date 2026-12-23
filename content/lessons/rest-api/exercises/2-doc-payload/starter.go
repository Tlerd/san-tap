package exercise

import (
	"encoding/json"
	"errors"
	"io"
)

const MaxBody = 1024

var ErrMalformed = errors.New("malformed body")

type FieldError struct {
	Field string
	Code  string
}

type ValidationError struct{ Fields []FieldError }

func (e *ValidationError) Error() string { return "validation failed" }

type Booking struct {
	CourtID  int `json:"courtId"`
	StartMin int `json:"startMin"`
	EndMin   int `json:"endMin"`
}

func DecodeBooking(r io.Reader) (Booking, error) {
	var b Booking
	err := json.NewDecoder(r).Decode(&b)
	return b, err
}
