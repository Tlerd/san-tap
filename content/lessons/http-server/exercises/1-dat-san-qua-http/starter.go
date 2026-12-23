package exercise

import (
	"encoding/json"
	"errors"
	"net/http"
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

// Sửa hàm này.
func NewMux(store *Store) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/bookings", func(w http.ResponseWriter, r *http.Request) {
		var in Booking
		json.NewDecoder(r.Body).Decode(&in)
		b, err := store.Add(in.Court, in.Hour)
		if err != nil {
			w.Write([]byte(err.Error()))
			return
		}
		json.NewEncoder(w).Encode(b)
	})
	return mux
}
