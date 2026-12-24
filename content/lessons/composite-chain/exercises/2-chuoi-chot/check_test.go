package exercise

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestChain(t *testing.T) {
	serve := func(user, role string) (int, string) {
		var seen []string
		mark := func(name string) Middleware {
			return func(next http.Handler) http.Handler {
				return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
					seen = append(seen, name)
					next.ServeHTTP(w, r)
				})
			}
		}
		h := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			seen = append(seen, "handler")
			w.WriteHeader(http.StatusCreated)
		})
		req := httptest.NewRequest("POST", "/owner/bookings", nil)
		req.Header.Set("X-User", user)
		req.Header.Set("X-Role", role)
		rec := httptest.NewRecorder()
		Chain(h, mark("log"), RequireUser, mark("sau-đăng-nhập"), RequireRole("OWNER"), mark("sau-vai-trò")).ServeHTTP(rec, req)
		return rec.Code, strings.Join(seen, ",")
	}
	check := func(user, role string, code int, order string) func(*testing.T) {
		return func(t *testing.T) {
			gotCode, got := serve(user, role)
			if gotCode != code || got != order {
				t.Errorf("Muốn status %d và chạy [%s], nhận %d và [%s]", code, order, gotCode, got)
			}
		}
	}
	t.Run("chủ sân đi hết chuỗi đúng thứ tự", check("u1", "OWNER", 201, "log,sau-đăng-nhập,sau-vai-trò,handler"))
	t.Run("chưa đăng nhập dừng ở chốt đầu", check("", "OWNER", 401, "log"))
	t.Run("sai vai trò dừng ở chốt hai", check("u1", "USER", 403, "log,sau-đăng-nhập"))
	t.Run("không có middleware thì chạy thẳng handler", func(t *testing.T) {
		rec := httptest.NewRecorder()
		Chain(http.NotFoundHandler()).ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
		if rec.Code != 404 {
			t.Errorf("Muốn 404, nhận %d", rec.Code)
		}
	})
}
