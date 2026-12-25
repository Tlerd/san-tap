package exercise

import (
	"context"
	"runtime"
	"testing"
	"time"
)

func call(t *testing.T, courts []int, check func(context.Context, int) bool) (int, bool) {
	t.Helper()
	type out struct {
		c  int
		ok bool
	}
	ch := make(chan out, 1)
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	go func() {
		c, ok := FirstFree(ctx, courts, check)
		ch <- out{c, ok}
	}()
	select {
	case o := <-ch:
		return o.c, o.ok
	case <-time.After(300 * time.Millisecond):
		t.Fatal("FirstFree không trả về: nó đang chờ một kết quả không bao giờ tới")
		return 0, false
	}
}

func TestFirstFree(t *testing.T) {
	t.Run("trả sân trống", func(t *testing.T) {
		c, ok := call(t, []int{1, 2, 3}, func(_ context.Context, c int) bool { return c == 2 })
		if !ok || c != 2 {
			t.Errorf("Muốn (2, true), nhận (%d, %v)", c, ok)
		}
	})

	t.Run("không sân nào trống", func(t *testing.T) {
		c, ok := call(t, []int{1, 2, 3}, func(context.Context, int) bool { return false })
		if ok || c != 0 {
			t.Errorf("Muốn (0, false), nhận (%d, %v)", c, ok)
		}
	})

	t.Run("trả ngay và hủy các lượt còn lại", func(t *testing.T) {
		cancelled := make(chan struct{}, 2)
		c, ok := call(t, []int{1, 2, 3}, func(ctx context.Context, c int) bool {
			if c == 3 {
				return true
			}
			<-ctx.Done()
			cancelled <- struct{}{}
			return false
		})
		if !ok || c != 3 {
			t.Fatalf("Muốn (3, true), nhận (%d, %v)", c, ok)
		}
		for range 2 {
			select {
			case <-cancelled:
			case <-time.After(200 * time.Millisecond):
				t.Fatal("Lượt hỏi còn lại không bị hủy. Tạo context con và defer cancel()")
			}
		}
	})

	t.Run("nhiều sân cùng trống không rò goroutine", func(t *testing.T) {
		before := runtime.NumGoroutine()
		for range 20 {
			call(t, []int{1, 2, 3, 4, 5}, func(context.Context, int) bool { return true })
		}
		left := 0
		for range 200 {
			if left = runtime.NumGoroutine() - before; left <= 0 {
				return
			}
			time.Sleep(time.Millisecond)
		}
		t.Errorf("Còn %d goroutine kẹt sau 20 lượt gọi. Ai nhận kết quả đến muộn? Cho channel đủ buffer", left)
	})
}
