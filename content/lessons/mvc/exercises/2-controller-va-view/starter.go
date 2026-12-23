package exercise

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
)

var (
	ErrInvalid = errors.New("giờ không hợp lệ")
	ErrTaken   = errors.New("sân đã có người")
)

type Booking struct {
	ID, Court, Start, End, Price int
	Customer                     string
	OwnerNote                    string // ghi chú nội bộ của chủ sân
}

type Booker interface {
	Book(court, start, hours int, customer string) (Booking, error)
}

// Sửa hàm này, thêm View nếu cần.
func NewHandler(m Booker) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /bookings", func(w http.ResponseWriter, r *http.Request) {
		court, _ := strconv.Atoi(r.FormValue("court"))
		start, _ := strconv.Atoi(r.FormValue("start"))
		hours, _ := strconv.Atoi(r.FormValue("hours"))
		b, err := m.Book(court, start, hours, r.FormValue("customer"))
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		json.NewEncoder(w).Encode(b)
	})
	return mux
}
