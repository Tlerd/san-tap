package exercise

import (
	"encoding/json"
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
	p := Problem{Status: 500, Code: "INTERNAL", Title: "Lỗi hệ thống"}
	var invalid *ValidationError
	switch {
	case errors.Is(err, ErrSlotTaken):
		p = Problem{Status: 409, Code: "SLOT_TAKEN", Title: "Khung giờ đã có người đặt"}
	case errors.Is(err, ErrNotOwner):
		p = Problem{Status: 403, Code: "NOT_OWNER", Title: "Bạn không quản lý sân này"}
	case errors.Is(err, ErrUnavailable):
		p = Problem{Status: 503, Code: "UNAVAILABLE", Title: "Tạm thời quá tải, hãy thử lại"}
		w.Header().Set("Retry-After", "5")
	case errors.As(err, &invalid):
		p = Problem{Status: 422, Code: "VALIDATION", Title: "Dữ liệu không hợp lệ", Errors: invalid.Fields}
	}
	w.Header().Set("Content-Type", "application/problem+json")
	w.WriteHeader(p.Status)
	_ = json.NewEncoder(w).Encode(p)
}
