package exercise

import (
	"encoding/json"
	"errors"
	"net/http"
	"time"
)

var (
	ErrInvalid   = errors.New("giờ không hợp lệ")
	ErrKeyReused = errors.New("khóa đã dùng cho đơn khác")
	ErrTaken     = errors.New("giờ đã có người")
)

type Request struct {
	CourtID int       `json:"courtId"`
	Start   time.Time `json:"startAt"`
	End     time.Time `json:"endAt"`
}

type Booking struct {
	ID      int `json:"id"`
	CourtID int `json:"courtId"`
	Price   int `json:"price"`
}

type Handler struct {
	User func(*http.Request) (customerID int, ok bool)
	Book func(customerID int, key string, req Request) (Booking, bool, error)
}

// ServeHTTP đang tin mọi thứ và luôn trả 200.
func (h Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	var req Request
	json.NewDecoder(r.Body).Decode(&req)
	cust, _ := h.User(r)
	b, _, err := h.Book(cust, r.Header.Get("Idempotency-Key"), req)
	if err != nil {
		http.Error(w, err.Error(), http.StatusOK)
		return
	}
	json.NewEncoder(w).Encode(b)
}
