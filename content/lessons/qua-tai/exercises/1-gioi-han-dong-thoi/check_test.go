package exercise

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func serve(h http.Handler, path string) <-chan *httptest.ResponseRecorder {
	out := make(chan *httptest.ResponseRecorder, 1)
	go func() {
		w := httptest.NewRecorder()
		defer func() {
			recover()
			out <- w
		}()
		h.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
	}()
	return out
}

// app có /slow giữ chỗ tới khi mở cổng, /panic nổ, còn lại trả 200.
func app(entered chan struct{}, gate chan struct{}) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/slow":
			entered <- struct{}{}
			<-gate
		case "/panic":
			panic("lỗi trong handler")
		}
	})
}

func wait(t *testing.T, ch <-chan *httptest.ResponseRecorder, why string) *httptest.ResponseRecorder {
	t.Helper()
	select {
	case w := <-ch:
		return w
	case <-time.After(500 * time.Millisecond):
		t.Fatal(why)
		return nil
	}
}

func TestLimit(t *testing.T) {
	t.Run("đầy thì trả 503 ngay, có Retry-After", func(t *testing.T) {
		entered, gate := make(chan struct{}, 10), make(chan struct{})
		defer close(gate)
		h := Limit(2, app(entered, gate))
		serve(h, "/slow")
		serve(h, "/slow")
		<-entered
		<-entered
		w := wait(t, serve(h, "/slow"), "Request thứ ba đang phải chờ. Đầy thì từ chối ngay, đừng xếp hàng")
		if w.Code != http.StatusServiceUnavailable {
			t.Fatalf("Muốn 503 khi đã có 2 request đang dở với giới hạn 2, nhận %d", w.Code)
		}
		if got := w.Header().Get("Retry-After"); got != "1" {
			t.Fatalf("Muốn header Retry-After: 1, nhận %q", got)
		}
	})
	t.Run("xong thì trả chỗ", func(t *testing.T) {
		entered, gate := make(chan struct{}, 10), make(chan struct{})
		h := Limit(1, app(entered, gate))
		first := serve(h, "/slow")
		<-entered
		close(gate)
		wait(t, first, "Request đầu không kết thúc")
		for i := range 5 {
			if w := wait(t, serve(h, "/ok"), "Request bị treo"); w.Code != 200 {
				t.Fatalf("Request tuần tự thứ %d phải được 200, nhận %d. Chỗ chưa được trả lại", i+1, w.Code)
			}
		}
	})
	t.Run("panic cũng phải trả chỗ và không bị nuốt", func(t *testing.T) {
		h := Limit(1, app(nil, nil))
		func() {
			defer func() {
				if recover() == nil {
					t.Error("Panic của handler phải đi tiếp lên trên")
				}
			}()
			h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("GET", "/panic", nil))
		}()
		if w := wait(t, serve(h, "/ok"), "Request sau panic bị treo"); w.Code != 200 {
			t.Fatalf("Sau một panic, chỗ phải trống: muốn 200, nhận %d. Trả chỗ bằng defer", w.Code)
		}
	})
}
