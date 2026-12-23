package exercise

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func serve(t *testing.T, h http.Handler) (rec *httptest.ResponseRecorder) {
	t.Helper()
	rec = httptest.NewRecorder()
	defer func() {
		if v := recover(); v != nil {
			t.Fatalf("Panic lọt ra ngoài: %v. Recover phải bắt nó", v)
		}
	}()
	h.ServeHTTP(rec, httptest.NewRequest("POST", "/bookings", nil))
	return rec
}

func TestMiddleware(t *testing.T) {
	boom := http.HandlerFunc(func(http.ResponseWriter, *http.Request) { panic("mật khẩu db là hunter2") })

	t.Run("middleware đầu tiên nằm ngoài cùng", func(t *testing.T) {
		var trace []string
		mark := func(name string) Middleware {
			return func(next http.Handler) http.Handler {
				return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
					trace = append(trace, name+" vào")
					next.ServeHTTP(w, r)
					trace = append(trace, name+" ra")
				})
			}
		}
		h := http.HandlerFunc(func(http.ResponseWriter, *http.Request) { trace = append(trace, "handler") })
		serve(t, Chain(h, mark("a"), mark("b")))
		want := "a vào, b vào, handler, b ra, a ra"
		if got := strings.Join(trace, ", "); got != want {
			t.Errorf("Thứ tự: muốn %q, nhận %q", want, got)
		}
	})

	t.Run("panic thành 500 và không lộ chi tiết", func(t *testing.T) {
		rec := serve(t, Recover(boom))
		if rec.Code != 500 {
			t.Errorf("Muốn 500, nhận %d", rec.Code)
		}
		if strings.Contains(rec.Body.String(), "hunter2") {
			t.Errorf("Body lộ nội dung panic: %q. Chỉ trả câu chung", rec.Body.String())
		}
	})

	type entry struct {
		method, path string
		status       int
	}
	logged := func(t *testing.T, h http.Handler, extra ...Middleware) []entry {
		var got []entry
		log := AccessLog(func(m, p string, s int) { got = append(got, entry{m, p, s}) })
		serve(t, Chain(h, append([]Middleware{log}, extra...)...))
		return got
	}

	t.Run("log đúng status 409", func(t *testing.T) {
		h := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(409) })
		got := logged(t, h)
		if len(got) != 1 || got[0] != (entry{"POST", "/bookings", 409}) {
			t.Errorf("Muốn một dòng POST /bookings 409, nhận %v", got)
		}
	})

	t.Run("handler chỉ gọi Write thì log 200", func(t *testing.T) {
		h := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte("ok")) })
		got := logged(t, h)
		if len(got) != 1 || got[0].status != 200 {
			t.Errorf("Muốn một dòng status 200, nhận %v", got)
		}
	})

	t.Run("request bị panic vẫn được log là 500", func(t *testing.T) {
		got := logged(t, boom, Recover)
		if len(got) != 1 || got[0].status != 500 {
			t.Errorf("Muốn một dòng status 500, nhận %v", got)
		}
	})
}
