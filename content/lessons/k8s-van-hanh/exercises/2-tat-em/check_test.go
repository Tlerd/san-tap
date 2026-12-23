package exercise

import (
	"context"
	"net"
	"net/http"
	"sync/atomic"
	"testing"
	"time"
)

var client = &http.Client{Transport: &http.Transport{DisableKeepAlives: true}, Timeout: 2 * time.Second}

type run struct {
	url    string
	cancel context.CancelFunc
	done   chan error
	slow   atomic.Int32 // số request chậm đã làm xong
}

func start(t *testing.T, slow, drain, grace time.Duration) *run {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	r := &run{url: "http://" + ln.Addr().String(), cancel: cancel, done: make(chan error, 1)}
	app := http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		if req.URL.Path == "/slow" {
			time.Sleep(slow)
			r.slow.Add(1)
		}
		w.Write([]byte("ok"))
	})
	go func() { r.done <- Serve(ctx, ln, app, drain, grace) }()
	t.Cleanup(cancel)
	return r
}

func (r *run) status(path string) int {
	res, err := client.Get(r.url + path)
	if err != nil {
		return 0
	}
	res.Body.Close()
	return res.StatusCode
}

func (r *run) wait(t *testing.T) error {
	t.Helper()
	select {
	case err := <-r.done:
		return err
	case <-time.After(1500 * time.Millisecond):
		t.Fatal("Serve không trả về sau khi ctx bị hủy")
		return nil
	}
}

func TestServe(t *testing.T) {
	t.Run("lúc bình thường", func(t *testing.T) {
		r := start(t, 0, 0, time.Second)
		for _, p := range []string{"/livez", "/readyz", "/bookings"} {
			if s := r.status(p); s != 200 {
				t.Errorf("GET %s: muốn 200, nhận %d", p, s)
			}
		}
	})
	t.Run("trong lúc drain: hết sẵn sàng nhưng vẫn phục vụ", func(t *testing.T) {
		r := start(t, 0, 400*time.Millisecond, time.Second)
		r.status("/livez")
		r.cancel()
		time.Sleep(100 * time.Millisecond)
		if s := r.status("/readyz"); s != 503 {
			t.Errorf("/readyz sau khi hủy: muốn 503, nhận %d", s)
		}
		if s := r.status("/bookings"); s != 200 {
			t.Errorf("request tới muộn trong lúc drain: muốn 200, nhận %d (0 là không nối được)", s)
		}
		if s := r.status("/livez"); s != 200 {
			t.Errorf("/livez trong lúc tắt: muốn 200, nhận %d", s)
		}
		if err := r.wait(t); err != nil {
			t.Errorf("tắt khi không còn request dở: muốn nil, nhận %v", err)
		}
		if s := r.status("/bookings"); s != 0 {
			t.Errorf("sau khi Serve trả về, server vẫn trả %d", s)
		}
	})
	t.Run("request đang dở được làm nốt", func(t *testing.T) {
		r := start(t, 400*time.Millisecond, 0, time.Second)
		got := make(chan int, 1)
		go func() { got <- r.status("/slow") }()
		time.Sleep(100 * time.Millisecond)
		r.cancel()
		err := r.wait(t)
		if r.slow.Load() != 1 {
			t.Error("Serve trả về khi request đặt sân còn đang chạy. Process sẽ thoát và cắt ngang nó.")
		}
		if s := <-got; s != 200 {
			t.Errorf("request đang dở: muốn 200, nhận %d (0 là bị cắt kết nối)", s)
		}
		if err != nil {
			t.Errorf("mọi request đã xong: muốn nil, nhận %v", err)
		}
	})
	t.Run("quá grace thì báo lỗi", func(t *testing.T) {
		r := start(t, 900*time.Millisecond, 0, 100*time.Millisecond)
		go r.status("/slow")
		time.Sleep(100 * time.Millisecond)
		r.cancel()
		began := time.Now()
		if err := r.wait(t); err == nil {
			t.Error("request dài hơn grace: muốn lỗi, nhận nil")
		}
		if took := time.Since(began); took > 600*time.Millisecond {
			t.Errorf("chờ %v, quá lâu so với grace 100ms", took)
		}
	})
}
