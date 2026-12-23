package exercise

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func call(h http.Handler, method, path, body string) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
	return rec
}

func wantStatus(t *testing.T, rec *httptest.ResponseRecorder, status int, what string) {
	t.Helper()
	if rec.Code != status {
		t.Fatalf("%s: muốn status %d, nhận %d, body %q", what, status, rec.Code, rec.Body.String())
	}
}

func TestAPI(t *testing.T) {
	t.Run("tạo mới trả 201 kèm Location và JSON", func(t *testing.T) {
		rec := call(NewMux(&Store{}), "POST", "/bookings", `{"court":3,"hour":19}`)
		wantStatus(t, rec, 201, "Đặt sân trống")
		if got := rec.Header().Get("Location"); got != "/bookings/1" {
			t.Errorf("Header Location: muốn /bookings/1, nhận %q", got)
		}
		if got := rec.Header().Get("Content-Type"); got != "application/json" {
			t.Errorf("Content-Type: muốn application/json, nhận %q. Đặt header trước WriteHeader", got)
		}
		var b Booking
		if err := json.Unmarshal(rec.Body.Bytes(), &b); err != nil || b.ID != 1 || b.Court != 3 || b.Hour != 19 {
			t.Errorf("Body: muốn booking id 1, sân 3, 19 giờ, nhận %q", rec.Body.String())
		}
	})

	t.Run("giờ đã có người trả 409 và lỗi dạng JSON", func(t *testing.T) {
		h := NewMux(&Store{})
		call(h, "POST", "/bookings", `{"court":3,"hour":19}`)
		rec := call(h, "POST", "/bookings", `{"court":3,"hour":19}`)
		wantStatus(t, rec, 409, "Đặt lần hai cùng giờ")
		var e map[string]string
		if err := json.Unmarshal(rec.Body.Bytes(), &e); err != nil || e["error"] == "" {
			t.Errorf(`Body lỗi: muốn {"error":"..."}, nhận %q`, rec.Body.String())
		}
	})

	t.Run("request viết sai trả 400 và không tạo gì", func(t *testing.T) {
		bad := []string{`{"court":3,`, `{"court":3,"huor":19}`, `{"court":0,"hour":19}`, `{"court":3,"hour":23}`, `{"court":3,"hour":5}`, `{"court":3,"hour":19,"id":99}`}
		for _, body := range bad {
			store := &Store{}
			rec := call(NewMux(store), "POST", "/bookings", body)
			wantStatus(t, rec, 400, "Body "+body)
			if _, ok := store.Get(1); ok {
				t.Fatalf("Body %s bị từ chối nhưng vẫn tạo booking. Thiếu return sau khi trả lỗi?", body)
			}
		}
	})

	t.Run("sai method trả 405 và không đặt sân", func(t *testing.T) {
		store := &Store{}
		h := NewMux(store)
		for _, m := range []string{"GET", "DELETE"} {
			rec := call(h, m, "/bookings", `{"court":3,"hour":19}`)
			wantStatus(t, rec, 405, m+" /bookings")
		}
		if _, ok := store.Get(1); ok {
			t.Error("GET hoặc DELETE đã tạo booking. Ghi method trong mẫu route")
		}
	})

	t.Run("đọc một booking theo id", func(t *testing.T) {
		h := NewMux(&Store{})
		call(h, "POST", "/bookings", `{"court":5,"hour":7}`)
		rec := call(h, "GET", "/bookings/1", "")
		wantStatus(t, rec, 200, "GET /bookings/1")
		var b Booking
		if err := json.Unmarshal(rec.Body.Bytes(), &b); err != nil || b.Court != 5 {
			t.Errorf("Muốn booking của sân 5, nhận %q", rec.Body.String())
		}
		for _, p := range []string{"/bookings/2", "/bookings/abc"} {
			rec := call(h, "GET", p, "")
			wantStatus(t, rec, 404, "GET "+p)
			if rec.Header().Get("Content-Type") != "application/json" {
				t.Errorf("GET %s: lỗi cũng phải là JSON", p)
			}
		}
	})
}
