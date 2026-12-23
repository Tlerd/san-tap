package exercise

import (
	"encoding/json"
	"errors"
	"html/template"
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

var page = template.Must(template.New("ok").Parse(
	`<h1>Đã giữ sân {{.Court}}</h1><p>Khách: {{.Customer}}</p><p>{{.Price}} đồng</p>`))

func renderHTML(w http.ResponseWriter, b Booking) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(http.StatusCreated)
	page.Execute(w, b)
}

func renderJSON(w http.ResponseWriter, b Booking) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(struct {
		ID    int `json:"id"`
		Court int `json:"court"`
		Price int `json:"price"`
	}{b.ID, b.Court, b.Price})
}

func NewHandler(m Booker) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /bookings", func(w http.ResponseWriter, r *http.Request) {
		court, err1 := strconv.Atoi(r.FormValue("court"))
		start, err2 := strconv.Atoi(r.FormValue("start"))
		hours, err3 := strconv.Atoi(r.FormValue("hours"))
		if err1 != nil || err2 != nil || err3 != nil {
			http.Error(w, "Dữ liệu sai", http.StatusBadRequest)
			return
		}
		b, err := m.Book(court, start, hours, r.FormValue("customer"))
		switch {
		case errors.Is(err, ErrInvalid):
			http.Error(w, err.Error(), http.StatusBadRequest)
		case errors.Is(err, ErrTaken):
			http.Error(w, err.Error(), http.StatusConflict)
		case err != nil:
			http.Error(w, "Lỗi server", http.StatusInternalServerError)
		case r.Header.Get("Accept") == "application/json":
			renderJSON(w, b)
		default:
			renderHTML(w, b)
		}
	})
	return mux
}
