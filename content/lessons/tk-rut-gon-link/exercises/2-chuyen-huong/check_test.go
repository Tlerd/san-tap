package exercise

import (
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"
)

var base = time.Date(2026, 12, 25, 19, 0, 0, 0, time.UTC)

var links = map[string]Link{
	"ok":    {URL: "https://san.example/match/1"},
	"soon":  {URL: "https://san.example/match/2", ExpiresAt: base.Add(20 * time.Second)},
	"later": {URL: "https://san.example/match/3", ExpiresAt: base.Add(time.Hour)},
	"edge":  {URL: "https://san.example/match/4", ExpiresAt: base},
	"off":   {URL: "https://san.example/match/5", Disabled: true},
}

func get(t *testing.T, code string, clicks chan string, dropped *atomic.Int64) *httptest.ResponseRecorder {
	t.Helper()
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{code}", Redirect(func(c string) (Link, bool) { l, ok := links[c]; return l, ok }, func() time.Time { return base }, clicks, dropped))
	rec := httptest.NewRecorder()
	done := make(chan struct{})
	go func() {
		mux.ServeHTTP(rec, httptest.NewRequest("GET", "/"+code, nil))
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(300 * time.Millisecond):
		t.Fatal("handler bị treo khi không ai nhận sự kiện. Gửi vào kênh phải không chặn (select với default)")
	}
	return rec
}

func TestRedirect(t *testing.T) {
	var dropped atomic.Int64
	t.Run("302 tới đích", func(t *testing.T) {
		rec := get(t, "ok", make(chan string, 1), &dropped)
		if rec.Code != http.StatusFound || rec.Header().Get("Location") != links["ok"].URL {
			t.Errorf("muốn 302 tới %s, nhận %d %q. 301 bị trình duyệt nhớ, không thu hồi được", links["ok"].URL, rec.Code, rec.Header().Get("Location"))
		}
	})
	t.Run("cache không sống lâu hơn link", func(t *testing.T) {
		for code, want := range map[string]string{"ok": "private, max-age=60", "soon": "private, max-age=20", "later": "private, max-age=60"} {
			if got := get(t, code, make(chan string, 1), &dropped).Header().Get("Cache-Control"); got != want {
				t.Errorf("mã %s: muốn Cache-Control %q, nhận %q", code, want, got)
			}
		}
	})
	t.Run("không có, hết hạn, đã tắt", func(t *testing.T) {
		clicks := make(chan string, 4)
		for code, want := range map[string]int{"nope": 404, "edge": 410, "off": 410} {
			rec := get(t, code, clicks, &dropped)
			if rec.Code != want || rec.Header().Get("Location") != "" {
				t.Errorf("mã %s: muốn %d và không có Location, nhận %d", code, want, rec.Code)
			}
		}
		if len(clicks) != 0 {
			t.Errorf("lượt không chuyển hướng không được tính là lượt bấm, đã đếm %d", len(clicks))
		}
	})
	t.Run("đếm lượt bấm không chặn", func(t *testing.T) {
		var n atomic.Int64
		clicks := make(chan string, 1)
		get(t, "ok", clicks, &n)
		rec := get(t, "later", clicks, &n)
		if rec.Code != http.StatusFound || n.Load() != 1 || len(clicks) != 1 || <-clicks != "ok" {
			t.Errorf("kênh đầy: vẫn 302 và dropped = 1, nhận %d, dropped = %d", rec.Code, n.Load())
		}
	})
}
