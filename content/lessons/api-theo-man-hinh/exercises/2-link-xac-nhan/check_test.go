package exercise

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

var t0 = time.Date(2026, 1, 10, 12, 0, 0, 0, time.UTC)

func setup() (*Store, http.Handler) {
	s := NewStore()
	s.Add("tok", Link{BookingID: 42, ExpiresAt: t0.Add(time.Hour)}, "pending")
	s.Add("old", Link{BookingID: 43, ExpiresAt: t0.Add(-time.Minute)}, "pending")
	s.Add("gone", Link{BookingID: 44, ExpiresAt: t0.Add(time.Hour)}, "cancelled")
	return s, NewHandler(s, func() time.Time { return t0 })
}

func call(h http.Handler, method, path string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest(method, path, nil))
	return w
}

func TestConfirm(t *testing.T) {
	t.Run("máy quét GET và HEAD nhiều lần không đổi gì", func(t *testing.T) {
		s, h := setup()
		var last *httptest.ResponseRecorder
		for range 5 {
			call(h, "HEAD", "/confirm/tok")
			last = call(h, "GET", "/confirm/tok")
		}
		if s.Writes != 0 || len(s.Notified) != 0 || s.Status(42) != "pending" {
			t.Errorf("GET phải chỉ đọc: muốn đơn vẫn pending, nhận %q, %d lần ghi, %d thông báo", s.Status(42), s.Writes, len(s.Notified))
		}
		body := strings.ToLower(last.Body.String())
		if last.Code != 200 || !strings.Contains(body, `method="post"`) || !strings.Contains(body, "<button") {
			t.Errorf(`GET: muốn 200 và form method="post" có button, nhận %d %q`, last.Code, body)
		}
		if last.Header().Get("Referrer-Policy") != "no-referrer" {
			t.Errorf("GET: muốn header Referrer-Policy: no-referrer")
		}
		if strings.Contains(body, "submit()") {
			t.Errorf("Trang không được tự gửi form: máy quét chạy JavaScript sẽ xác nhận giúp")
		}
	})
	t.Run("bấm hai lần chỉ báo một lần", func(t *testing.T) {
		s, h := setup()
		a, b := call(h, "POST", "/confirm/tok"), call(h, "POST", "/confirm/tok")
		if a.Code != 200 || b.Code != 200 || s.Status(42) != "confirmed" || len(s.Notified) != 1 {
			t.Errorf("Muốn 200, 200, confirmed, 1 thông báo. Nhận %d, %d, %s, %d", a.Code, b.Code, s.Status(42), len(s.Notified))
		}
	})
	t.Run("hai mươi lần POST cùng lúc", func(t *testing.T) {
		s, h := setup()
		var wg sync.WaitGroup
		start := make(chan struct{})
		for range 20 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				<-start
				call(h, "POST", "/confirm/tok")
			}()
		}
		close(start)
		wg.Wait()
		if len(s.Notified) != 1 {
			t.Errorf("Muốn đúng 1 thông báo, nhận %d. Đọc Status rồi SetStatus để hở chỗ cho request khác chen vào.", len(s.Notified))
		}
	})
	t.Run("hết hạn đã hủy và token lạ", func(t *testing.T) {
		s, h := setup()
		if c := call(h, "POST", "/confirm/old").Code; c != 410 || s.Status(43) != "pending" {
			t.Errorf("Link hết hạn: muốn 410 và đơn giữ nguyên, nhận %d, %s", c, s.Status(43))
		}
		if c := call(h, "POST", "/confirm/gone").Code; c != 409 || s.Status(44) != "cancelled" || len(s.Notified) != 0 {
			t.Errorf("Đơn đã hủy: muốn 409 và giữ cancelled, nhận %d, %s", c, s.Status(44))
		}
		if a, b := call(h, "GET", "/confirm/x").Code, call(h, "POST", "/confirm/x").Code; a != 404 || b != 404 {
			t.Errorf("Token lạ: muốn 404 cho cả GET và POST, nhận %d và %d", a, b)
		}
		if c := call(h, "PUT", "/confirm/tok").Code; c != 405 {
			t.Errorf("PUT: muốn 405, nhận %d", c)
		}
	})
}
