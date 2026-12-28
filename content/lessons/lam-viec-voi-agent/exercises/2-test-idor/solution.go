package exercise

import (
	"net/http"
	"net/http/httptest"
	"strings"
)

// Secret là ghi chú chỉ chủ đơn số 1 được thấy.
const Secret = "GHI-CHU-CUA-AN"

func get(h http.Handler, user string) (int, string) {
	req := httptest.NewRequest("GET", "/orders/1", nil)
	if user != "" {
		req.Header.Set("X-User", user)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec.Code, rec.Body.String()
}

func CheckOrderAccess(h http.Handler) []string {
	var out []string
	code, body := get(h, "")
	denied := code == 401 || code == 403 || code == 404
	if !denied || strings.Contains(body, Secret) {
		out = append(out, "an-danh")
	}
	code, body = get(h, "an")
	if code != 200 || !strings.Contains(body, Secret) {
		out = append(out, "chu-don")
	}
	code, body = get(h, "binh")
	if (code != 403 && code != 404) || strings.Contains(body, Secret) {
		out = append(out, "nguoi-khac")
	}
	return out
}
