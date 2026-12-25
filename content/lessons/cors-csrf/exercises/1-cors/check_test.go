package exercise

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

const site = "https://santap.vn"

func call(method, origin, reqMethod string) (*httptest.ResponseRecorder, bool) {
	ran := false
	h := CORS([]string{site}, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { ran = true }))
	r := httptest.NewRequest(method, "/bookings/1", nil)
	if origin != "" {
		r.Header.Set("Origin", origin)
	}
	if reqMethod != "" {
		r.Header.Set("Access-Control-Request-Method", reqMethod)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w, ran
}

func list(w *httptest.ResponseRecorder, name string) []string {
	var out []string
	for _, v := range w.Header().Values(name) {
		for _, p := range strings.Split(v, ",") {
			out = append(out, strings.ToLower(strings.TrimSpace(p)))
		}
	}
	return out
}

func has(w *httptest.ResponseRecorder, name, want string) bool {
	for _, v := range list(w, name) {
		if v == strings.ToLower(want) {
			return true
		}
	}
	return false
}

func TestCORS(t *testing.T) {
	t.Run("origin được phép nhận đúng header", func(t *testing.T) {
		w, ran := call("GET", site, "")
		if w.Header().Get("Access-Control-Allow-Origin") != site || w.Header().Get("Access-Control-Allow-Credentials") != "true" || !ran {
			t.Errorf("Muốn Allow-Origin %s, Allow-Credentials true và gọi next, nhận %v, next=%v", site, w.Header(), ran)
		}
	})
	t.Run("origin lạ không nhận header nào", func(t *testing.T) {
		for _, o := range []string{"https://trang-la.example", "https://evilsantap.vn", "https://santap.vn.evil.example", "http://santap.vn", "https://santap.vn:8443", "null", ""} {
			w, ran := call("GET", o, "")
			if got := w.Header().Get("Access-Control-Allow-Origin"); got != "" {
				t.Errorf("Origin %q: muốn không có Allow-Origin, nhận %q. So nguyên chuỗi, đừng chép ngược.", o, got)
			}
			if !ran {
				t.Errorf("Origin %q: request thường vẫn phải tới next. CORS không phải phân quyền.", o)
			}
		}
	})
	t.Run("preflight được trả lời mà không chạy handler", func(t *testing.T) {
		w, ran := call("OPTIONS", site, "DELETE")
		if ran || w.Code < 200 || w.Code > 299 {
			t.Fatalf("Muốn status 2xx và không gọi next, nhận %d, next=%v", w.Code, ran)
		}
		for _, m := range []string{"GET", "POST", "DELETE"} {
			if !has(w, "Access-Control-Allow-Methods", m) {
				t.Errorf("Allow-Methods thiếu %s", m)
			}
		}
		if !has(w, "Access-Control-Allow-Headers", "Content-Type") || !has(w, "Access-Control-Allow-Headers", "X-CSRF-Token") {
			t.Errorf("Allow-Headers thiếu Content-Type hoặc X-CSRF-Token: %v", w.Header())
		}
		if w.Header().Get("Access-Control-Allow-Origin") != site || w.Header().Get("Access-Control-Allow-Credentials") != "true" {
			t.Errorf("Preflight cũng cần Allow-Origin và Allow-Credentials: %v", w.Header())
		}
	})
	t.Run("preflight từ origin lạ bị từ chối", func(t *testing.T) {
		w, ran := call("OPTIONS", "https://trang-la.example", "DELETE")
		if w.Code != 403 || ran || w.Header().Get("Access-Control-Allow-Origin") != "" {
			t.Errorf("Muốn 403, không gọi next, không có Allow-Origin, nhận %d next=%v %v", w.Code, ran, w.Header())
		}
	})
	t.Run("Vary có Origin và OPTIONS thường vẫn tới next", func(t *testing.T) {
		for _, o := range []string{site, "https://trang-la.example"} {
			w, _ := call("GET", o, "")
			if !has(w, "Vary", "Origin") {
				t.Errorf("Origin %q: muốn Vary chứa Origin, nhận %v", o, w.Header().Values("Vary"))
			}
		}
		if _, ran := call("OPTIONS", site, ""); !ran {
			t.Errorf("OPTIONS không có Access-Control-Request-Method không phải preflight")
		}
	})
}
