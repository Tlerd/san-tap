package exercise

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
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

func fail(w http.ResponseWriter, status int, code string) {
	w.Header().Set("Content-Type", "application/problem+json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(map[string]string{"code": code})
}

func (h Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	cust, ok := h.User(r)
	if !ok {
		fail(w, http.StatusUnauthorized, "UNAUTHENTICATED")
		return
	}
	key := r.Header.Get("Idempotency-Key")
	if key == "" {
		fail(w, http.StatusBadRequest, "NO_KEY")
		return
	}
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
	dec.DisallowUnknownFields()
	var req Request
	if err := dec.Decode(&req); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			fail(w, http.StatusRequestEntityTooLarge, "TOO_LARGE")
		} else {
			fail(w, http.StatusBadRequest, "BAD_BODY")
		}
		return
	}
	b, _, err := h.Book(cust, key, req)
	switch {
	case errors.Is(err, ErrInvalid):
		fail(w, http.StatusUnprocessableEntity, "INVALID_TIME")
	case errors.Is(err, ErrKeyReused):
		fail(w, http.StatusUnprocessableEntity, "KEY_REUSED")
	case errors.Is(err, ErrTaken):
		fail(w, http.StatusConflict, "SLOT_TAKEN")
	case err != nil:
		fail(w, http.StatusInternalServerError, "INTERNAL")
	default:
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Location", "/bookings/"+strconv.Itoa(b.ID))
		w.WriteHeader(http.StatusCreated)
		json.NewEncoder(w).Encode(b)
	}
}
