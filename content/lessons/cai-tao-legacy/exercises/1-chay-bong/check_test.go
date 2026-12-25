package exercise

import (
	"errors"
	"strings"
	"testing"
)

var get = Request{"GET", "/price"}

func say(s string) Handler { return func(Request) (string, error) { return s, nil } }

func exact(a, b string) bool { return a == b }

func TestServe(t *testing.T) {
	t.Run("người dùng luôn nhận kết quả bản cũ", func(t *testing.T) {
		body, diff, err := Serve(get, say("100"), say("120"), exact)
		if body != "100" || diff != "mismatch" || err != nil {
			t.Errorf("Muốn 100, mismatch, nil. Nhận %q, %q, %v", body, diff, err)
		}
	})

	t.Run("bộ so sánh quyết định thế nào là giống", func(t *testing.T) {
		_, diff, _ := Serve(get, say("100 "), say("100"), func(a, b string) bool { return strings.TrimSpace(a) == strings.TrimSpace(b) })
		if diff != "same" {
			t.Errorf("Muốn same, nhận %q", diff)
		}
	})

	t.Run("lệnh ghi không được chạy bóng", func(t *testing.T) {
		calls := 0
		spy := func(Request) (string, error) { calls++; return "ok", nil }
		body, diff, _ := Serve(Request{"POST", "/bookings"}, say("đã đặt"), spy, exact)
		if calls != 0 || diff != "skipped" || body != "đã đặt" {
			t.Errorf("POST mà chạy bóng là đặt sân hai lần: next bị gọi %d lần, diff %q", calls, diff)
		}
	})

	t.Run("bản mới hỏng không lan sang người dùng", func(t *testing.T) {
		for name, next := range map[string]Handler{
			"lỗi":   func(Request) (string, error) { return "", errors.New("boom") },
			"panic": func(Request) (string, error) { panic("boom") },
		} {
			body, diff, err := func() (b, d string, e error) {
				defer func() {
					if recover() != nil {
						t.Errorf("Panic của bản bóng (%s) đã thoát ra ngoài", name)
					}
				}()
				return Serve(get, say("100"), next, exact)
			}()
			if body != "100" || diff != "shadow-error" || err != nil {
				t.Errorf("%s: muốn 100, shadow-error, nil. Nhận %q, %q, %v", name, body, diff, err)
			}
		}
	})

	t.Run("bản cũ lỗi thì trả đúng lỗi đó", func(t *testing.T) {
		boom := errors.New("không tìm thấy sân")
		_, diff, err := Serve(get, func(Request) (string, error) { return "", boom }, say("x"), exact)
		if !errors.Is(err, boom) || diff != "skipped" {
			t.Errorf("Muốn lỗi của bản cũ và skipped, nhận %v, %q", err, diff)
		}
	})
}
