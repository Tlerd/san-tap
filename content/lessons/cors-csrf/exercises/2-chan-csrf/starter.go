package exercise

import "net/http"

type Guard struct {
	Key     []byte
	Trusted map[string]bool
}

func (g *Guard) Token(sessionID string) string {
	return "co-dinh"
}

// Protect mới chỉ kiểm token có mặt. Hãy sửa.
func (g *Guard) Protect(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost && r.Header.Get("X-CSRF-Token") == "" {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		next.ServeHTTP(w, r)
	})
}
