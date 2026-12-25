package exercise

import (
	"errors"
	"strconv"
	"sync"
	"testing"
	"time"
)

var t0 = time.Date(2026, 1, 2, 9, 0, 0, 0, time.UTC)

func newBook() *Book { return &Book{Max: 2, TTL: time.Minute} }

func want(t *testing.T, got, want error, why string) {
	t.Helper()
	if !errors.Is(got, want) {
		t.Errorf("%s: muốn %v, nhận %v", why, want, got)
	}
}

func TestBook(t *testing.T) {
	t.Run("khung đang giữ thì người khác không lấy được", func(t *testing.T) {
		b := newBook()
		want(t, b.Hold("an", "s1", t0), nil, "lần đầu")
		want(t, b.Hold("binh", "s1", t0.Add(time.Second)), ErrTaken, "khung đang giữ")
	})
	t.Run("mỗi người có trần riêng", func(t *testing.T) {
		b := newBook()
		b.Hold("an", "s1", t0)
		b.Hold("an", "s2", t0)
		want(t, b.Hold("an", "s3", t0), ErrLimit, "lượt thứ ba của cùng người")
		want(t, b.Hold("binh", "s3", t0), nil, "người khác")
	})
	t.Run("hết hạn thì nhả chỗ và trả lại lượt", func(t *testing.T) {
		b := newBook()
		b.Hold("an", "s1", t0)
		b.Hold("an", "s2", t0)
		later := t0.Add(time.Minute)
		want(t, b.Hold("an", "s3", later), nil, "lượt cũ hết hạn không còn tính")
		want(t, b.Hold("binh", "s1", later), nil, "khung hết hạn được giữ lại")
		want(t, b.Confirm("an", "s2", later), ErrNoHold, "xác nhận lượt đã hết hạn")
	})
	t.Run("chỉ chủ lượt giữ xác nhận được, xác nhận rồi thì giữ luôn", func(t *testing.T) {
		b := newBook()
		b.Hold("an", "s1", t0)
		want(t, b.Confirm("binh", "s1", t0), ErrNoHold, "người khác xác nhận")
		want(t, b.Confirm("an", "s9", t0), ErrNoHold, "khung chưa giữ")
		want(t, b.Confirm("an", "s1", t0), nil, "chủ lượt giữ")
		want(t, b.Hold("binh", "s1", t0.Add(time.Hour)), ErrTaken, "khung đã xác nhận")
		want(t, b.Hold("an", "s2", t0), nil, "lượt đã xác nhận không chiếm trần")
		want(t, b.Hold("an", "s3", t0), nil, "lượt đã xác nhận không chiếm trần")
	})
	t.Run("gọi cùng lúc vẫn không vượt trần", func(t *testing.T) {
		for range 20 {
			b := newBook()
			b.Hold("x", "seed", t0)
			var wg sync.WaitGroup
			var mu sync.Mutex
			ok := 0
			start := make(chan struct{})
			for i := range 50 {
				wg.Go(func() {
					<-start
					if b.Hold("an", strconv.Itoa(i), t0) == nil {
						mu.Lock()
						ok++
						mu.Unlock()
					}
				})
			}
			close(start)
			wg.Wait()
			if ok != 2 {
				t.Fatalf("50 lượt cùng lúc với trần 2: muốn 2 thành công, nhận %d", ok)
			}
		}
	})
}
