package exercise

import (
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// crowd cho n request cùng hỏi một key, chỉ mở cổng khi mọi request đã vào fn hoặc đã chờ.
func crowd(t *testing.T, n int, result string, fail error) (calls, waits int, vals []string, errs []error) {
	t.Helper()
	entered := make(chan struct{}, n)
	waiting := make(chan struct{}, n)
	gate := make(chan struct{})
	g := &Group{OnWait: func() { waiting <- struct{}{} }}
	var count atomic.Int32
	var mu sync.Mutex
	var wg sync.WaitGroup
	for range n {
		wg.Add(1)
		go func() {
			defer wg.Done()
			v, err := g.Do("hot", func() (string, error) {
				count.Add(1)
				entered <- struct{}{}
				<-gate
				return result, fail
			})
			mu.Lock()
			vals = append(vals, v)
			errs = append(errs, err)
			mu.Unlock()
		}()
	}
	limit := time.After(time.Second)
collect:
	for range n {
		select {
		case <-entered:
		case <-waiting:
			waits++
		case <-limit:
			break collect
		}
	}
	close(gate)
	wg.Wait()
	return int(count.Load()), waits, vals, errs
}

func TestGroup(t *testing.T) {
	t.Run("50 request cùng key thì fn chạy đúng một lần", func(t *testing.T) {
		calls, waits, vals, _ := crowd(t, 50, "sân A", nil)
		if calls != 1 {
			t.Fatalf("Muốn fn chạy 1 lần, nó chạy %d lần. Người tới sau phải chờ lượt đang chạy", calls)
		}
		if waits != 49 {
			t.Fatalf("Muốn 49 request gọi OnWait trước khi chờ, thấy %d", waits)
		}
		for _, v := range vals {
			if v != "sân A" {
				t.Fatalf("Mọi request phải nhận cùng kết quả, có request nhận %q", v)
			}
		}
	})
	t.Run("lỗi được trả cho cả nhóm", func(t *testing.T) {
		boom := errors.New("database quá tải")
		calls, _, _, errs := crowd(t, 10, "", boom)
		if calls != 1 {
			t.Fatalf("Muốn fn chạy 1 lần, nó chạy %d lần", calls)
		}
		for _, err := range errs {
			if !errors.Is(err, boom) {
				t.Fatalf("Người đang chờ cũng phải nhận lỗi, có người nhận %v", err)
			}
		}
	})
	t.Run("xong rồi thì quên, không biến thành cache", func(t *testing.T) {
		g := &Group{}
		n := 0
		if _, err := g.Do("k", func() (string, error) { n++; return "", errors.New("lỗi tạm") }); err == nil {
			t.Fatal("Lần đầu phải trả lỗi của fn")
		}
		v, err := g.Do("k", func() (string, error) { n++; return "mới", nil })
		if n != 2 || v != "mới" || err != nil {
			t.Fatalf("Lần gọi sau phải chạy fn lại, nhận %q, %v, số lần chạy %d. Đừng giữ kết quả hay lỗi cũ", v, err, n)
		}
	})
	t.Run("key này đang nạp không chặn key khác", func(t *testing.T) {
		g := &Group{}
		started, gate := make(chan struct{}), make(chan struct{})
		slow := make(chan struct{})
		go func() {
			defer close(slow)
			g.Do("a", func() (string, error) { close(started); <-gate; return "a", nil })
		}()
		<-started
		other := make(chan struct{})
		go func() {
			defer close(other)
			g.Do("b", func() (string, error) { return "b", nil })
		}()
		select {
		case <-other:
		case <-time.After(500 * time.Millisecond):
			t.Error("Key b bị kẹt vì key a đang nạp. Đừng giữ mutex khi chạy fn")
		}
		close(gate)
		<-slow
	})
}
