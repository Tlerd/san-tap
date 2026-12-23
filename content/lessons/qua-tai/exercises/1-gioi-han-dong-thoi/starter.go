package exercise

import "net/http"

func Limit(max int, next http.Handler) http.Handler {
	// Bản này nhận tất cả.
	return next
}
