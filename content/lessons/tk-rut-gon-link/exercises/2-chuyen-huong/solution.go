package exercise

import (
	"fmt"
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
		code := r.PathValue("code")
		l, ok := lookup(code)
		if !ok {
			http.NotFound(w, r)
			return
		}
		at := now()
		age := 60
		if !l.ExpiresAt.IsZero() {
			age = min(age, int(l.ExpiresAt.Sub(at).Seconds()))
		}
		if l.Disabled || (!l.ExpiresAt.IsZero() && !at.Before(l.ExpiresAt)) {
			http.Error(w, "Link không còn dùng được", http.StatusGone)
			return
		}
		select {
		case clicks <- code:
		default:
			dropped.Add(1)
		}
		w.Header().Set("Cache-Control", fmt.Sprintf("private, max-age=%d", age))
		http.Redirect(w, r, l.URL, http.StatusFound)
	}
}
