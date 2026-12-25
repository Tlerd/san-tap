package exercise

import (
	"fmt"
	"sync"
	"testing"
	"time"
)

func clock() (func() time.Time, func(time.Duration)) {
	var mu sync.Mutex
	now := time.Date(2026, 12, 25, 19, 0, 0, 0, time.UTC)
	return func() time.Time {
			mu.Lock()
			defer mu.Unlock()
			return now
		}, func(d time.Duration) {
			mu.Lock()
			defer mu.Unlock()
			now = now.Add(d)
		}
}

func TestHold(t *testing.T) {
	t.Run("50 người cùng giữ một ô, đúng một người được", func(t *testing.T) {
		now, _ := clock()
		s := NewStore(now)
		var wg sync.WaitGroup
		won := make(chan string, 50)
		for i := range 50 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				if s.Hold("san3-19h", fmt.Sprint(i), time.Minute) {
					won <- fmt.Sprint(i)
				}
			}()
		}
		wg.Wait()
		if len(won) != 1 {
			t.Fatalf("Muốn đúng 1 người giữ được, có %d", len(won))
		}
	})

	t.Run("hết hạn thì người khác giữ được dù chưa Sweep", func(t *testing.T) {
		now, tick := clock()
		s := NewStore(now)
		s.Hold("o1", "an", 10*time.Minute)
		if s.Hold("o1", "binh", 10*time.Minute) {
			t.Fatal("Còn hạn thì Bình không được giữ")
		}
		tick(10 * time.Minute)
		if _, ok := s.Owner("o1"); ok {
			t.Fatal("Đúng giờ hết hạn thì Owner phải báo không ai giữ")
		}
		if !s.Hold("o1", "binh", 10*time.Minute) {
			t.Fatal("Item cũ chưa bị xóa nhưng đã hết hạn: Bình phải giữ được")
		}
		if who, _ := s.Owner("o1"); who != "binh" {
			t.Fatalf("Muốn binh đang giữ, nhận %q", who)
		}
	})

	t.Run("chính chủ gọi lại thì được gia hạn", func(t *testing.T) {
		now, tick := clock()
		s := NewStore(now)
		s.Hold("o1", "an", 10*time.Minute)
		tick(8 * time.Minute)
		if !s.Hold("o1", "an", 10*time.Minute) {
			t.Fatal("An đang giữ thì gọi lại phải được")
		}
		tick(8 * time.Minute)
		if who, ok := s.Owner("o1"); !ok || who != "an" {
			t.Fatalf("Đã gia hạn nên An vẫn giữ, nhận %q %v", who, ok)
		}
	})

	t.Run("Sweep chỉ dọn item hết hạn", func(t *testing.T) {
		now, tick := clock()
		s := NewStore(now)
		s.Hold("cu", "an", time.Minute)
		s.Hold("moi", "binh", time.Hour)
		tick(5 * time.Minute)
		if n := s.Sweep(); n != 1 || s.Len() != 1 {
			t.Fatalf("Muốn xóa 1 còn 1, nhận xóa %d còn %d", n, s.Len())
		}
	})
}
