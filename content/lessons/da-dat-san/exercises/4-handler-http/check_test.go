package exercise

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

const body = `{"courtId":3,"startAt":"2027-03-02T19:00:00+07:00","endAt":"2027-03-02T20:00:00+07:00"}`

type call struct {
	cust, n int
	key     string
}

func send(user bool, key, payload string, result error) (*httptest.ResponseRecorder, call) {
	var seen call
	h := Handler{
		User: func(*http.Request) (int, bool) { return 7, user },
		Book: func(cust int, key string, req Request) (Booking, bool, error) {
			seen = call{cust, seen.n + 1, key}
			if result != nil {
				return Booking{}, false, result
			}
			return Booking{ID: 42, CourtID: req.CourtID, Price: 150}, false, nil
		},
	}
	r := httptest.NewRequest("POST", "/bookings", strings.NewReader(payload))
	if key != "" {
		r.Header.Set("Idempotency-Key", key)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w, seen
}

func wantError(t *testing.T, w *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	var got struct{ Code string }
	json.Unmarshal(w.Body.Bytes(), &got)
	if w.Code != status || got.Code != code {
		t.Errorf("Muốn %d %s, nhận %d %q", status, code, w.Code, w.Body.String())
	}
	if ct := w.Header().Get("Content-Type"); ct != "application/problem+json" {
		t.Errorf("Muốn Content-Type application/problem+json, nhận %q", ct)
	}
}

func TestHandler(t *testing.T) {
	t.Run("tạo được thì 201 kèm Location", func(t *testing.T) {
		w, seen := send(true, "k1", body, nil)
		var b Booking
		json.Unmarshal(w.Body.Bytes(), &b)
		if w.Code != 201 || w.Header().Get("Location") != "/bookings/42" || b.ID != 42 || b.CourtID != 3 {
			t.Errorf("Muốn 201, Location /bookings/42, đơn 42 sân 3; nhận %d %q %s", w.Code, w.Header().Get("Location"), w.Body)
		}
		if seen != (call{7, 1, "k1"}) {
			t.Errorf("Muốn Book được gọi một lần cho khách 7 với khóa k1, nhận %+v", seen)
		}
	})

	t.Run("chưa đăng nhập hoặc thiếu khóa thì không gọi Book", func(t *testing.T) {
		w, seen := send(false, "k1", body, nil)
		wantError(t, w, 401, "UNAUTHENTICATED")
		w2, seen2 := send(true, "", body, nil)
		wantError(t, w2, 400, "NO_KEY")
		if seen.n+seen2.n != 0 {
			t.Errorf("Book không được gọi")
		}
	})

	t.Run("body hỏng hoặc gửi kèm giá và id khách bị từ chối", func(t *testing.T) {
		for _, bad := range []string{`{`, `{"courtId":"ba"}`, strings.Replace(body, "{", `{"price":1,`, 1), strings.Replace(body, "{", `{"customerId":8,`, 1)} {
			w, seen := send(true, "k1", bad, nil)
			wantError(t, w, 400, "BAD_BODY")
			if seen.n != 0 {
				t.Errorf("Book không được gọi với body %s", bad)
			}
		}
	})

	t.Run("body quá lớn", func(t *testing.T) {
		w, _ := send(true, "k1", `{"courtId":3,"startAt":"`+strings.Repeat("x", 5000)+`"}`, nil)
		wantError(t, w, 413, "TOO_LARGE")
	})

	t.Run("mỗi lỗi nghiệp vụ một mã, kể cả khi bị bọc", func(t *testing.T) {
		for err, want := range map[error]struct {
			status int
			code   string
		}{ErrInvalid: {422, "INVALID_TIME"}, ErrKeyReused: {422, "KEY_REUSED"}, ErrTaken: {409, "SLOT_TAKEN"}} {
			w, _ := send(true, "k1", body, fmt.Errorf("book: %w", err))
			wantError(t, w, want.status, want.code)
		}
	})

	t.Run("lỗi lạ thì 500 và không lộ chi tiết", func(t *testing.T) {
		w, _ := send(true, "k1", body, errors.New(`pq: relation "booking" does not exist`))
		wantError(t, w, 500, "INTERNAL")
		if strings.Contains(w.Body.String(), "relation") {
			t.Errorf("Body lộ lỗi nội bộ: %s", w.Body)
		}
	})
}
