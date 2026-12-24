package exercise

import (
	"errors"
	"sync"
	"testing"
	"time"
)

type clock struct{ t time.Time }

func (c *clock) now() time.Time          { return c.t }
func (c *clock) add(d time.Duration)     { c.t = c.t.Add(d) }
func newClock() *clock                   { return &clock{time.Unix(1_800_000_000, 0)} }
func fits(b *Budget, c string, n int) bool { _, err := b.Reserve(c, n); return err == nil }

func TestBudget(t *testing.T) {
	t.Run("một khách không chiếm hết hạn mức chung", func(t *testing.T) {
		b := New(1000, 600, newClock().now)
		if !fits(b, "A", 600) {
			t.Fatal("A còn đủ 600 của mình")
		}
		if fits(b, "A", 100) {
			t.Fatal("A đã dùng hết trần riêng 600, không được dùng phần chung còn lại")
		}
		if !fits(b, "B", 400) {
			t.Fatal("B phải dùng được 400 còn lại")
		}
		if fits(b, "C", 100) {
			t.Fatal("Trần chung 1000 đã hết, C phải chờ")
		}
	})

	t.Run("bị từ chối thì không trừ bucket nào", func(t *testing.T) {
		b := New(1000, 600, newClock().now)
		fits(b, "A", 600)
		fits(b, "B", 500) // trượt trần chung
		fits(b, "A", 300) // trượt trần riêng
		if !fits(b, "B", 400) {
			t.Fatal("Hai lời gọi bị từ chối không được làm mất hạn mức: còn đúng 400 chung")
		}
	})

	t.Run("báo đúng thời gian chờ và nạp lại theo phút", func(t *testing.T) {
		c := newClock()
		b := New(600, 600, c.now)
		fits(b, "A", 600)
		_, err := b.Reserve("A", 100)
		var w *WaitError
		if !errors.As(err, &w) || w.Wait < 9900*time.Millisecond || w.Wait > 10100*time.Millisecond {
			t.Fatalf("Nạp 10 mỗi giây, thiếu 100: muốn WaitError 10s, nhận %v", err)
		}
		c.add(10 * time.Second)
		if !fits(b, "A", 100) {
			t.Fatal("Sau 10 giây phải đủ 100")
		}
	})

	t.Run("quyết toán hoàn phần thừa đúng một lần", func(t *testing.T) {
		b := New(1000, 1000, newClock().now)
		r, err := b.Reserve("A", 1000)
		if err != nil {
			t.Fatal(err)
		}
		r.Settle(300)
		r.Settle(300)
		if !fits(b, "A", 700) {
			t.Fatal("Giữ 1000, dùng 300 thì phải còn 700")
		}
		if fits(b, "A", 1) {
			t.Fatal("Quyết toán hai lần đã hoàn hai lần")
		}
	})

	t.Run("dùng nhiều hơn phần giữ thì nợ", func(t *testing.T) {
		c := newClock()
		b := New(600, 600, c.now)
		r, err := b.Reserve("A", 600)
		if err != nil {
			t.Fatal(err)
		}
		r.Settle(900)
		c.add(30 * time.Second)
		if fits(b, "A", 1) {
			t.Fatal("Nợ 300, nạp 300 sau 30 giây thì về 0, chưa đủ cho lời gọi mới")
		}
	})

	t.Run("yêu cầu lớn hơn trần thì từ chối hẳn", func(t *testing.T) {
		b := New(1000, 600, newClock().now)
		if _, err := b.Reserve("A", 700); !errors.Is(err, ErrTooLarge) {
			t.Fatalf("700 lớn hơn trần riêng 600: chờ cũng vô ích, muốn ErrTooLarge, nhận %v", err)
		}
	})

	t.Run("20 lời gọi song song không vượt trần", func(t *testing.T) {
		b := New(1000, 1000, newClock().now)
		var wg sync.WaitGroup
		var mu sync.Mutex
		passed := 0
		for range 20 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				if fits(b, "A", 300) {
					mu.Lock()
					passed++
					mu.Unlock()
				}
			}()
		}
		wg.Wait()
		if passed != 3 {
			t.Fatalf("Trần 1000, mỗi lời giữ 300: muốn 3 lời qua, nhận %d", passed)
		}
	})
}
