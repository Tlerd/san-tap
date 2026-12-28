package exercise

import (
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// crowd cho 50 người gọi cùng key trong lúc query còn đang chạy.
func crowd(g *Group, val string, err error) (runs int32, vals []string, errs []error) {
	var n atomic.Int32
	gate := make(chan struct{})
	var wg sync.WaitGroup
	vals, errs = make([]string, 50), make([]error, 50)
	for i := range 50 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			vals[i], errs[i] = g.Do("kenh-1", func() (string, error) {
				n.Add(1)
				<-gate
				return val, err
			})
		}()
	}
	time.Sleep(100 * time.Millisecond)
	close(gate)
	wg.Wait()
	return n.Load(), vals, errs
}

func TestGroup(t *testing.T) {
	t.Run("50 người cùng đọc chỉ tốn một query", func(t *testing.T) {
		runs, vals, _ := crowd(&Group{}, "50 tin", nil)
		if runs != 1 {
			t.Errorf("Muốn fn chạy 1 lần, chạy %d lần", runs)
		}
		for _, v := range vals {
			if v != "50 tin" {
				t.Fatalf("Ai cũng phải nhận \"50 tin\", có người nhận %q", v)
			}
		}
	})
	t.Run("lỗi của query chung tới tất cả", func(t *testing.T) {
		boom := errors.New("database quá tải")
		_, _, errs := crowd(&Group{}, "", boom)
		for _, err := range errs {
			if !errors.Is(err, boom) {
				t.Fatalf("Người chờ cũng phải nhận lỗi, có người nhận %v", err)
			}
		}
	})
	t.Run("xong rồi thì lần sau hỏi lại database", func(t *testing.T) {
		g := &Group{}
		runs := 0
		for range 3 {
			_, _ = g.Do("kenh-1", func() (string, error) { runs++; return "", errors.New("lỗi tạm") })
		}
		if runs != 3 {
			t.Errorf("Ba lần gọi lần lượt phải chạy fn 3 lần, chạy %d. Đừng giữ kết quả cũ", runs)
		}
	})
	t.Run("kênh khác không phải chờ kênh đang chậm", func(t *testing.T) {
		g := &Group{}
		gate, started := make(chan struct{}), make(chan struct{})
		defer close(gate)
		go func() {
			_, _ = g.Do("cham", func() (string, error) { close(started); <-gate; return "", nil })
		}()
		<-started
		done := make(chan struct{})
		go func() {
			_, _ = g.Do("nhanh", func() (string, error) { return "", nil })
			close(done)
		}()
		select {
		case <-done:
		case <-time.After(500 * time.Millisecond):
			t.Error("Kênh \"nhanh\" bị kẹt. Đừng giữ mutex trong lúc chạy fn")
		}
	})
}
