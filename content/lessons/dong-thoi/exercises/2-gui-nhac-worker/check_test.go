package exercise

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"testing"
	"time"
)

func phones(n int) []string {
	out := make([]string, n)
	for i := range out {
		out[i] = fmt.Sprintf("09%04d", i)
	}
	return out
}

func TestSendAll(t *testing.T) {
	t.Run("mỗi số đúng một lần", func(t *testing.T) {
		var mu sync.Mutex
		got := map[string]int{}
		sent, err := SendAll(context.Background(), phones(2000), 50, func(_ context.Context, p string) error {
			mu.Lock()
			defer mu.Unlock()
			got[p]++
			return nil
		})
		if err != nil || sent != 2000 || len(got) != 2000 {
			t.Fatalf("Muốn 2000 tin, nhận sent=%d, %d số, lỗi %v. sent thiếu thường là do tăng biến không khóa", sent, len(got), err)
		}
		for p, n := range got {
			if n != 1 {
				t.Fatalf("Số %s bị gửi %d lần", p, n)
			}
		}
	})
	t.Run("đúng số worker chạy cùng lúc", func(t *testing.T) {
		var mu sync.Mutex
		running, most := 0, 0
		full := make(chan struct{})
		var once sync.Once
		open := func() { once.Do(func() { close(full) }) }
		timer := time.AfterFunc(300*time.Millisecond, open)
		defer timer.Stop()
		SendAll(context.Background(), phones(12), 4, func(context.Context, string) error {
			mu.Lock()
			running++
			most = max(most, running)
			if running == 4 {
				open()
			}
			mu.Unlock()
			<-full // giữ lần gửi cho tới khi đủ 4 lần cùng chạy
			time.Sleep(5 * time.Millisecond)
			mu.Lock()
			running--
			mu.Unlock()
			return nil
		})
		if most != 4 {
			t.Errorf("workers = 4 thì lúc nhiều nhất phải có 4 lần gửi, nhận %d", most)
		}
	})
	t.Run("lỗi được gộp, tin khác vẫn đi", func(t *testing.T) {
		e1, e2 := errors.New("sai số"), errors.New("hết tiền")
		sent, err := SendAll(context.Background(), phones(10), 3, func(_ context.Context, p string) error {
			switch p {
			case "090002":
				return e1
			case "090007":
				return e2
			}
			return nil
		})
		if sent != 8 || !errors.Is(err, e1) || !errors.Is(err, e2) {
			t.Errorf("Muốn sent=8 và cả hai lỗi, nhận sent=%d, lỗi %v", sent, err)
		}
	})
	t.Run("chỉ về khi mọi lần gửi đã xong", func(t *testing.T) {
		var mu sync.Mutex
		running, finished := 0, 0
		SendAll(context.Background(), phones(9), 3, func(context.Context, string) error {
			mu.Lock()
			running++
			mu.Unlock()
			time.Sleep(10 * time.Millisecond)
			mu.Lock()
			running--
			finished++
			mu.Unlock()
			return nil
		})
		mu.Lock()
		defer mu.Unlock()
		if running != 0 || finished != 9 {
			t.Errorf("Lúc SendAll trả về còn %d lần đang chạy, mới xong %d/9. Hãy chờ các worker", running, finished)
		}
	})
	t.Run("hủy thì không gửi thêm", func(t *testing.T) {
		ctx, cancel := context.WithCancel(context.Background())
		defer cancel()
		var mu sync.Mutex
		started := 0
		three := make(chan struct{})
		go func() {
			select {
			case <-three:
			case <-time.After(300 * time.Millisecond):
			}
			cancel()
		}()
		_, err := SendAll(ctx, phones(100), 3, func(ctx context.Context, _ string) error {
			mu.Lock()
			started++
			if started == 3 {
				close(three)
			}
			mu.Unlock()
			<-ctx.Done()
			return nil // tin này lỡ đi rồi
		})
		mu.Lock()
		defer mu.Unlock()
		if started != 3 {
			t.Errorf("Hủy khi 3 tin đang gửi: muốn đúng 3 lần send, nhận %d", started)
		}
		if !errors.Is(err, context.Canceled) {
			t.Errorf("Muốn errors.Is(err, context.Canceled), nhận %v", err)
		}
	})
	t.Run("context đã hủy từ đầu thì không gửi gì", func(t *testing.T) {
		ctx, cancel := context.WithCancel(context.Background())
		cancel()
		var mu sync.Mutex
		calls := 0
		sent, err := SendAll(ctx, phones(50), 3, func(context.Context, string) error {
			mu.Lock()
			calls++
			mu.Unlock()
			return nil
		})
		if calls != 0 || sent != 0 || !errors.Is(err, context.Canceled) {
			t.Errorf("Muốn không gọi send và lỗi Canceled, nhận %d lần gọi, sent=%d, lỗi %v", calls, sent, err)
		}
	})
}
