package exercise

import (
	"errors"
	"net/http"
)

var (
	ErrSlotTaken   = errors.New("slot taken")
	ErrNotOwner    = errors.New("not owner")
	ErrUnavailable = errors.New("unavailable")
)

type FieldError struct {
	Field string `json:"field"`
	Code  string `json:"code"`
}

type ValidationError struct{ Fields []FieldError }

func (e *ValidationError) Error() string { return "validation failed" }

type Problem struct {
	Title  string       `json:"title"`
	Status int          `json:"status"`
	Code   string       `json:"code"`
	Errors []FieldError `json:"errors,omitempty"`
}

// WriteProblem ghi lỗi ra response theo bảng trong đề.
func WriteProblem(w http.ResponseWriter, err error) {
	http.Error(w, err.Error(), http.StatusInternalServerError)
}
