package exercise

import (
	"errors"
	"fmt"
	"slices"
	"testing"
)

const body = `{"khách":"Bình"}`

var post = fmt.Sprintf("POST /api/bookings HTTP/1.1\r\nHost: santap.example\r\nContent-Length: %d\r\n\r\n%s", len(body), body)

const get = "GET /api/venues HTTP/1.1\r\nHost: santap.example\r\n\r\n"

var (
	wantPost = Request{"POST", "/api/bookings", body}
	wantGet  = Request{"GET", "/api/venues", ""}
)

func feed(t *testing.T, chunks ...string) []Request {
	t.Helper()
	var p Parser
	var all []Request
	for _, c := range chunks {
		got, err := p.Feed([]byte(c))
		if err != nil {
			t.Fatalf("Request hợp lệ mà nhận lỗi: %v", err)
		}
		all = append(all, got...)
	}
	return all
}

func want(t *testing.T, got []Request, exp ...Request) {
	t.Helper()
	if !slices.Equal(got, exp) {
		t.Errorf("Muốn %+v, nhận %+v", exp, got)
	}
}

func TestParser(t *testing.T) {
	t.Run("một request trọn trong một khúc", func(t *testing.T) {
		want(t, feed(t, post), wantPost)
	})
	t.Run("request tới từng byte một", func(t *testing.T) {
		var chunks []string
		for i := range len(post) {
			chunks = append(chunks, post[i:i+1])
		}
		want(t, feed(t, chunks...), wantPost)
	})
	t.Run("hai request dính trong một khúc", func(t *testing.T) {
		want(t, feed(t, post+get), wantPost, wantGet)
	})
	t.Run("một request rưỡi rồi mới tới phần còn lại", func(t *testing.T) {
		all := get + post
		cut := len(all) - 5
		want(t, feed(t, all[:cut], all[cut:]), wantGet, wantPost)
	})
	t.Run("tên header viết thường", func(t *testing.T) {
		raw := "POST /api/bookings HTTP/1.1\r\ncontent-length: 2\r\n\r\nok"
		want(t, feed(t, raw), Request{"POST", "/api/bookings", "ok"})
	})
	t.Run("Content-Length sai bị từ chối", func(t *testing.T) {
		for _, v := range []string{"abc", "-1"} {
			var p Parser
			_, err := p.Feed([]byte("POST /x HTTP/1.1\r\nContent-Length: " + v + "\r\n\r\n"))
			if !errors.Is(err, ErrBadRequest) {
				t.Errorf("Content-Length %q: muốn ErrBadRequest, nhận %v", v, err)
			}
		}
	})
}
