package exercise

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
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
	raw, err := io.ReadAll(io.LimitReader(r, MaxBody+1))
	if err != nil || len(raw) > MaxBody {
		return Booking{}, ErrMalformed
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.DisallowUnknownFields()
	var in struct {
		CourtID  *int `json:"courtId"`
		StartMin *int `json:"startMin"`
		EndMin   *int `json:"endMin"`
	}
	if err := dec.Decode(&in); err != nil {
		return Booking{}, fmt.Errorf("%w: %v", ErrMalformed, err)
	}
	if err := dec.Decode(&struct{}{}); err != io.EOF {
		return Booking{}, ErrMalformed
	}

	var bad []FieldError
	add := func(field, code string) { bad = append(bad, FieldError{field, code}) }

	switch {
	case in.CourtID == nil:
		add("courtId", "required")
	case *in.CourtID < 1:
		add("courtId", "invalid")
	}
	minute := func(field string, v *int) bool {
		if v == nil {
			add(field, "required")
			return false
		}
		if *v < 0 || *v > 1440 || *v%30 != 0 {
			add(field, "invalid")
			return false
		}
		return true
	}
	startOK := minute("startMin", in.StartMin)
	endOK := minute("endMin", in.EndMin)
	if startOK && endOK && *in.EndMin <= *in.StartMin {
		add("endMin", "before_start")
	}
	if len(bad) > 0 {
		return Booking{}, &ValidationError{Fields: bad}
	}
	return Booking{CourtID: *in.CourtID, StartMin: *in.StartMin, EndMin: *in.EndMin}, nil
}
