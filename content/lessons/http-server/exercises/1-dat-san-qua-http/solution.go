package exercise

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"sync"
)

var ErrTaken = errors.New("giờ này đã có người đặt")

type Booking struct {
	ID    int `json:"id"`
	Court int `json:"court"`
	Hour  int `json:"hour"`
}

type Store struct {
	mu   sync.Mutex
	rows []Booking
}

func (s *Store) Add(court, hour int) (Booking, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, b := range s.rows {
		if b.Court == court && b.Hour == hour {
			return Booking{}, ErrTaken
		}
	}
	b := Booking{ID: len(s.rows) + 1, Court: court, Hour: hour}
	s.rows = append(s.rows, b)
	return b, nil
}

func (s *Store) Get(id int) (Booking, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if id < 1 || id > len(s.rows) {
		return Booking{}, false
	}
	return s.rows[id-1], true
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func NewMux(store *Store) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /bookings", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Court int `json:"court"`
			Hour  int `json:"hour"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16))
		dec.DisallowUnknownFields()
		if err := dec.Decode(&in); err != nil {
			writeError(w, http.StatusBadRequest, "JSON không đọc được")
			return
		}
		if in.Court < 1 || in.Hour < 6 || in.Hour > 21 {
			writeError(w, http.StatusBadRequest, "Sân hoặc giờ không hợp lệ")
			return
		}
		b, err := store.Add(in.Court, in.Hour)
		if errors.Is(err, ErrTaken) {
			writeError(w, http.StatusConflict, err.Error())
			return
		}
		if err != nil {
			writeError(w, http.StatusInternalServerError, "Lỗi server")
			return
		}
		w.Header().Set("Location", "/bookings/"+strconv.Itoa(b.ID))
		writeJSON(w, http.StatusCreated, b)
	})
	mux.HandleFunc("GET /bookings/{id}", func(w http.ResponseWriter, r *http.Request) {
		id, err := strconv.Atoi(r.PathValue("id"))
		b, ok := store.Get(id)
		if err != nil || !ok {
			writeError(w, http.StatusNotFound, "Không có booking này")
			return
		}
		writeJSON(w, http.StatusOK, b)
	})
	return mux
}
