package exercise

import (
	"fmt"
	"io"
	"net/http"
	"time"
)

type Window struct{ From, To time.Time }

type Policy struct {
	DeprecatedAt time.Time
	Sunset       time.Time
	Brownouts    []Window
}

// Retire bọc handler của API v1.
func Retire(p Policy, now func() time.Time, record func(key string), next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		key := r.Header.Get("X-Api-Key-Id")
		if key == "" {
			key = "unknown"
		}
		record(key)
		h := w.Header()
		h.Set("Deprecation", fmt.Sprintf("@%d", p.DeprecatedAt.Unix()))
		h.Set("Sunset", p.Sunset.UTC().Format(http.TimeFormat))
		t := now()
		for _, win := range p.Brownouts {
			if !t.Before(win.From) && t.Before(win.To) {
				h.Set("Cache-Control", "no-store")
				h.Set("Content-Type", "application/problem+json")
				w.WriteHeader(http.StatusGone)
				_, _ = io.WriteString(w, `{"title":"API v1 đang tắt thử","status":410}`)
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}
