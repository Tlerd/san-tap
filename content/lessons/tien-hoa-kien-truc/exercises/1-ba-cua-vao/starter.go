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

func PlaceBooking(repo Repo, o Order) error {
	return repo.Add(o)
}

func Handler(repo Repo) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var o Order
		if err := json.NewDecoder(r.Body).Decode(&o); err != nil {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		if o.Hours < 1 || o.Hours > 3 || o.Start < 0 || o.Start+o.Hours > 24 {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		if err := PlaceBooking(repo, o); err != nil {
			w.WriteHeader(http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusCreated)
	}
}

// Bản cũ: nhận mọi dòng đọc được, lỗi gì cũng bỏ qua.
func ImportCSV(repo Repo, r io.Reader) (imported int, skipped []int, err error) {
	sc := bufio.NewScanner(r)
	for line := 1; sc.Scan(); line++ {
		p := strings.Split(sc.Text(), ",")
		if len(p) != 3 {
			skipped = append(skipped, line)
			continue
		}
		court, _ := strconv.Atoi(p[0])
		start, _ := strconv.Atoi(p[1])
		hours, _ := strconv.Atoi(p[2])
		if PlaceBooking(repo, Order{court, start, hours}) == nil {
			imported++
		}
	}
	return imported, skipped, sc.Err()
}
