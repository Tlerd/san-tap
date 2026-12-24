package exercise

import (
	"bufio"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
)

var ErrBadHours = errors.New("chỉ đặt từ 1 tới 3 giờ, trong ngày")

type Order struct {
	Court int `json:"court"`
	Start int `json:"start"`
	Hours int `json:"hours"`
}

type Repo interface{ Add(o Order) error }

// PlaceBooking giữ luật cho mọi kênh.
func PlaceBooking(repo Repo, o Order) error {
	if o.Hours < 1 || o.Hours > 3 || o.Start < 0 || o.Start+o.Hours > 24 {
		return ErrBadHours
	}
	return repo.Add(o)
}

func Handler(repo Repo) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var o Order
		if err := json.NewDecoder(r.Body).Decode(&o); err != nil {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		switch err := PlaceBooking(repo, o); {
		case errors.Is(err, ErrBadHours):
			w.WriteHeader(http.StatusBadRequest)
		case err != nil:
			w.WriteHeader(http.StatusInternalServerError)
		default:
			w.WriteHeader(http.StatusCreated)
		}
	}
}

func parse(line string) (Order, bool) {
	p := strings.Split(line, ",")
	if len(p) != 3 {
		return Order{}, false
	}
	var n [3]int
	for i := range p {
		v, err := strconv.Atoi(strings.TrimSpace(p[i]))
		if err != nil {
			return Order{}, false
		}
		n[i] = v
	}
	return Order{n[0], n[1], n[2]}, true
}

func ImportCSV(repo Repo, r io.Reader) (imported int, skipped []int, err error) {
	sc := bufio.NewScanner(r)
	for line := 1; sc.Scan(); line++ {
		o, ok := parse(sc.Text())
		if !ok {
			skipped = append(skipped, line)
			continue
		}
		switch err := PlaceBooking(repo, o); {
		case errors.Is(err, ErrBadHours):
			skipped = append(skipped, line)
		case err != nil:
			return imported, skipped, err
		default:
			imported++
		}
	}
	return imported, skipped, sc.Err()
}
