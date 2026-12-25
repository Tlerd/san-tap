package exercise

import (
	"errors"
	"maps"
	"sync"
	"testing"
	"time"
)

func flush(t *testing.T, c *Counter, db map[int]int, calls *int) {
	t.Helper()
	if err := c.Flush(func(p, d int) error { *calls++; db[p] += d; return nil }); err != nil {
		t.Fatalf("Flush lỗi: %v", err)
	}
}

func TestLikes(t *testing.T) {
	t.Run("bấm lặp chỉ tính một", func(t *testing.T) {
		c, db, n := New(), map[int]int{}, 0
		c.Like(1, 9)
		c.Like(1, 9)
		c.Like(2, 9)
		c.Unlike(3, 9)
		flush(t, c, db, &n)
		if db[9] != 2 || n != 1 {
			t.Errorf("Muốn 2 lượt trong một lần ghi, nhận %d sau %d lần", db[9], n)
		}
	})
	t.Run("thích rồi bỏ thì không cần ghi", func(t *testing.T) {
		c, db, n := New(), map[int]int{}, 0
		c.Like(1, 9)
		c.Unlike(1, 9)
		flush(t, c, db, &n)
		if n != 0 {
			t.Errorf("Delta bằng 0 mà vẫn ghi %d lần", n)
		}
	})
	t.Run("ghi lỗi thì lần sau ghi lại, không đè lượt mới", func(t *testing.T) {
		c, db, n := New(), map[int]int{}, 0
		c.Like(1, 9)
		c.Like(1, 8)
		err := c.Flush(func(p, d int) error {
			if p == 9 {
				done := make(chan struct{})
				go func() { c.Like(2, 9); close(done) }()
				select {
				case <-done:
				case <-time.After(time.Second):
					t.Error("Like bị chặn trong lúc write chạy: đừng giữ khóa khi gọi write")
				}
				return errors.New("db bận")
			}
			db[p] += d
			return nil
		})
		if err == nil {
			t.Error("Flush phải trả lỗi của write")
		}
		flush(t, c, db, &n)
		if !maps.Equal(db, map[int]int{8: 1, 9: 2}) {
			t.Errorf("Muốn bài 8: 1, bài 9: 2, nhận %v", db)
		}
	})
	t.Run("nhiều goroutine", func(t *testing.T) {
		c, db, n := New(), map[int]int{}, 0
		var wg sync.WaitGroup
		for i := range 200 {
			wg.Go(func() { c.Like(i%50, 9) })
		}
		wg.Wait()
		flush(t, c, db, &n)
		if db[9] != 50 {
			t.Errorf("50 người khác nhau, muốn 50, nhận %d", db[9])
		}
	})
}
