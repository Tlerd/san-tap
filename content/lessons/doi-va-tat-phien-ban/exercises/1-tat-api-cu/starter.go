package exercise

import (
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
	return next
}
