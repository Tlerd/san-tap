package exercise

import (
	"net/http"
	"sync/atomic"
	"time"
)

type Link struct {
	URL       string
	ExpiresAt time.Time
	Disabled  bool
}

func Redirect(lookup func(code string) (Link, bool), now func() time.Time, clicks chan<- string, dropped *atomic.Int64) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		l, _ := lookup(r.PathValue("code"))
		clicks <- r.PathValue("code")
		http.Redirect(w, r, l.URL, http.StatusMovedPermanently)
	}
}
