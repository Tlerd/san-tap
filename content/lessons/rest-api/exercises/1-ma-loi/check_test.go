package exercise

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
)

func call(t *testing.T, err error) (*httptest.ResponseRecorder, Problem) {
	t.Helper()
	w := httptest.NewRecorder()
	WriteProblem(w, err)
	var p Problem
	if e := json.Unmarshal(w.Body.Bytes(), &p); e != nil {
		t.Fatalf("Body phải là JSON, nhận: %q", w.Body.String())
	}
	return w, p
}

func TestWriteProblem(t *testing.T) {
	cases := []struct {
		name   string
		err    error
		status int
		code   string
	}{
		{"giờ đã có người là 409", ErrSlotTaken, 409, "SLOT_TAKEN"},
		{"không phải chủ sân là 403", ErrNotOwner, 403, "NOT_OWNER"},
		{"lỗi đã bọc vẫn nhận ra", fmt.Errorf("đặt sân 3: %w", ErrSlotTaken), 409, "SLOT_TAKEN"},
		{"tạm thời không phục vụ được là 503", ErrUnavailable, 503, "UNAVAILABLE"},
		{"lỗi lạ là 500", errors.New("boom"), 500, "INTERNAL"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			w, p := call(t, c.err)
			if w.Code != c.status || p.Status != c.status || p.Code != c.code {
				t.Errorf("Muốn status %d và code %s, nhận status %d, body status %d, code %q", c.status, c.code, w.Code, p.Status, p.Code)
			}
			if got := w.Header().Get("Content-Type"); got != "application/problem+json" {
				t.Errorf("Content-Type muốn application/problem+json, nhận %q. Đặt header trước WriteHeader", got)
			}
			if p.Title == "" {
				t.Error("Body phải có title cho người đọc")
			}
		})
	}
	t.Run("503 nói cho client chờ bao lâu", func(t *testing.T) {
		w, _ := call(t, ErrUnavailable)
		if got := w.Result().Header.Get("Retry-After"); got != "5" {
			t.Errorf("Muốn Retry-After: 5, nhận %q", got)
		}
	})
	t.Run("lỗi validation giữ đủ các field sai", func(t *testing.T) {
		err := fmt.Errorf("decode: %w", &ValidationError{Fields: []FieldError{{"courtId", "required"}, {"endMin", "before_start"}}})
		w, p := call(t, err)
		if w.Code != 422 || p.Code != "VALIDATION" || len(p.Errors) != 2 {
			t.Errorf("Muốn 422 VALIDATION với 2 field, nhận %d %s với %d field", w.Code, p.Code, len(p.Errors))
		}
	})
	t.Run("không lộ chi tiết bên trong", func(t *testing.T) {
		w, _ := call(t, errors.New(`pq: relation "booking_secret" does not exist`))
		if strings.Contains(w.Body.String(), "booking_secret") {
			t.Errorf("Body để lộ tên bảng: %s. Ghi err vào log, trả câu chung cho client", w.Body.String())
		}
	})
}
