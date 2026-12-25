package exercise

import (
	"context"
	"errors"
	"testing"
	"testing/synctest"
	"time"
)

var errNotYet = errors.New("chưa có phiếu thu")

// ready trả một check chỉ thành công khi đã qua after. Nó đếm số lần gọi.
func ready(t *testing.T, after time.Duration, calls *int) func() error {
	start := time.Now()
	return func() error {
		*calls++
		if *calls > 500 {
			t.Fatal("check bị gọi quá 500 lần: vòng lặp không đợi giữa hai lần, hoặc không dừng khi hết hạn")
		}
		if time.Since(start) >= after {
			return nil
		}
		return errNotYet
	}
}

func TestEventually(t *testing.T) {
	t.Run("xong sẵn thì về ngay", func(t *testing.T) {
		synctest.Test(t, func(t *testing.T) {
			calls, start := 0, time.Now()
			err := Eventually(context.Background(), 50*time.Millisecond, ready(t, 0, &calls))
			if d := time.Since(start); err != nil || d != 0 || calls != 1 {
				t.Errorf("Muốn nil sau 0s và 1 lần gọi, nhận %v sau %v, %d lần", err, d, calls)
			}
		})
	})

	t.Run("hỏi lại theo nhịp và về sớm nhất có thể", func(t *testing.T) {
		synctest.Test(t, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			calls, start := 0, time.Now()
			err := Eventually(ctx, 50*time.Millisecond, ready(t, 230*time.Millisecond, &calls))
			if d := time.Since(start); err != nil || d != 250*time.Millisecond || calls != 6 {
				t.Errorf("Việc xong ở 230ms, nhịp 50ms: muốn về ở 250ms sau 6 lần gọi. Nhận %v ở %v, %d lần", err, d, calls)
			}
		})
	})

	t.Run("hết hạn thì trả đúng lúc và đủ hai lỗi", func(t *testing.T) {
		synctest.Test(t, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(context.Background(), time.Second)
			defer cancel()
			calls, start := 0, time.Now()
			err := Eventually(ctx, 300*time.Millisecond, ready(t, time.Hour, &calls))
			if d := time.Since(start); d != time.Second {
				t.Errorf("Hạn 1s: muốn về đúng ở 1s, về ở %v. Đợi nhịp và ctx.Done cùng một select", d)
			}
			if !errors.Is(err, context.DeadlineExceeded) || !errors.Is(err, errNotYet) {
				t.Errorf("Lỗi phải bọc cả hết hạn và lỗi cuối của check, nhận %v", err)
			}
		})
	})

	t.Run("bị hủy thì dừng", func(t *testing.T) {
		synctest.Test(t, func(t *testing.T) {
			ctx, cancel := context.WithCancel(context.Background())
			time.AfterFunc(120*time.Millisecond, cancel)
			calls, start := 0, time.Now()
			err := Eventually(ctx, 50*time.Millisecond, ready(t, time.Hour, &calls))
			if d := time.Since(start); !errors.Is(err, context.Canceled) || d != 120*time.Millisecond {
				t.Errorf("Muốn context.Canceled ở 120ms, nhận %v ở %v", err, d)
			}
		})
	})
}
