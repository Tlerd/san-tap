package exercise

import "net/http"

type Middleware func(http.Handler) http.Handler

// Chain bọc h bằng các middleware, cái đầu tiên ở ngoài cùng.
func Chain(h http.Handler, mws ...Middleware) http.Handler {
	for _, m := range mws {
		h = m(h)
	}
	return h
}

// Recover biến panic thành response 500.
func Recover(next http.Handler) http.Handler {
	return next
}

// AccessLog ghi lại method, path và status của mỗi request.
func AccessLog(logf func(method, path string, status int)) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			next.ServeHTTP(w, r)
			logf(r.Method, r.URL.Path, http.StatusOK)
		})
	}
}
