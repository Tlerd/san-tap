package exercise

import (
	"sync"
	"testing"
	"time"
)

func setup(rate float64, burst int) (*Limiter, *time.Time) {
	now := time.Date(2026, 1, 4, 20, 0, 0, 0, time.UTC)
	return New(rate, burst, func() time.Time { return now }), &now
}

func allowed(l *Limiter, key string, n int) int {
	ok := 0
	for range n {
		if yes, _ := l.Allow(key); yes {
			ok++
		}
	}
	return ok
}

func TestLimiter(t *testing.T) {
	t.Run("đợt dồn đầu chỉ qua bằng sức chứa", func(t *testing.T) {
		l, _ := setup(2, 5)
		if got := allowed(l, "an", 8); got != 5 {
			t.Fatalf("Thùng chứa 5, gửi 8 cùng lúc: muốn 5 qua, nhận %d", got)
		}
	})
	t.Run("thời gian chờ đúng bằng lúc có đủ một token", func(t *testing.T) {
		l, _ := setup(2, 5)
		allowed(l, "an", 5)
		ok, wait := l.Allow("an")
		if ok || wait < 499*time.Millisecond || wait > 501*time.Millisecond {
			t.Fatalf("Hết token, nạp 2 mỗi giây: muốn bị chặn và chờ 500ms, nhận ok=%v chờ %v", ok, wait)
		}
	})
	t.Run("phần token lẻ không bị mất", func(t *testing.T) {
		l, now := setup(2, 5)
		allowed(l, "an", 5)
		*now = now.Add(250 * time.Millisecond)
		if ok, _ := l.Allow("an"); ok {
			t.Fatal("Sau 250ms mới có nửa token, chưa được qua")
		}
		*now = now.Add(250 * time.Millisecond)
		if ok, _ := l.Allow("an"); !ok {
			t.Fatal("Hai lần 250ms là đủ 1 token. Đừng làm tròn xuống rồi đặt lại mốc thời gian")
		}
	})
	t.Run("nghỉ lâu cũng không tích quá sức chứa", func(t *testing.T) {
		l, now := setup(2, 5)
		allowed(l, "an", 1)
		*now = now.Add(time.Hour)
		if got := allowed(l, "an", 100); got != 5 {
			t.Fatalf("Nghỉ một giờ rồi dồn 100: muốn đúng 5 qua, nhận %d", got)
		}
	})
	t.Run("mỗi client một thùng riêng", func(t *testing.T) {
		l, _ := setup(1, 3)
		allowed(l, "script", 100)
		if got := allowed(l, "binh", 3); got != 3 {
			t.Fatalf("Script đã cạn thùng của nó, Bình vẫn phải qua 3, nhận %d", got)
		}
	})
	t.Run("200 goroutine không lấy quá số token", func(t *testing.T) {
		l, _ := setup(1, 50)
		var wg sync.WaitGroup
		var mu sync.Mutex
		ok := 0
		for range 200 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				if yes, _ := l.Allow("an"); yes {
					mu.Lock()
					ok++
					mu.Unlock()
				}
			}()
		}
		wg.Wait()
		if ok != 50 {
			t.Fatalf("Muốn đúng 50 qua, nhận %d. Đọc và trừ token phải nằm trong cùng một khóa", ok)
		}
	})
}
