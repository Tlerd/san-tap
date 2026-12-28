package exercise

import (
	"errors"
	"slices"
	"sync"
	"testing"
	"time"
)

// within chạy f và báo lỗi nếu nó kẹt hoặc panic.
func within(t *testing.T, what string, f func()) {
	t.Helper()
	done := make(chan any, 1)
	go func() {
		defer func() { done <- recover() }()
		f()
	}()
	select {
	case p := <-done:
		if p != nil {
			t.Fatalf("%s: không được panic, nhận %v", what, p)
		}
	case <-time.After(500 * time.Millisecond):
		t.Fatalf("%s: bị kẹt. Send không được chờ", what)
	}
}

func TestMailbox(t *testing.T) {
	t.Run("nhận đủ và đúng thứ tự", func(t *testing.T) {
		m := NewMailbox(3)
		within(t, "Gửi 3 tin vào hộp 3", func() {
			for _, s := range []string{"a", "b", "c"} {
				if err := m.Send(s); err != nil {
					t.Errorf("Gửi %q khi còn chỗ: muốn nil, nhận %v", s, err)
				}
			}
			m.Close()
		})
		var got []string
		within(t, "Đọc sau khi đóng", func() {
			for s := range m.Messages() {
				got = append(got, s)
			}
		})
		if !slices.Equal(got, []string{"a", "b", "c"}) {
			t.Errorf("Muốn đọc a b c, nhận %v", got)
		}
	})
	t.Run("đầy thì trả ErrFull ngay", func(t *testing.T) {
		m := NewMailbox(1)
		within(t, "Gửi tin thứ hai vào hộp 1", func() {
			_ = m.Send("a")
			if err := m.Send("b"); !errors.Is(err, ErrFull) {
				t.Errorf("Hộp đầy: muốn ErrFull, nhận %v", err)
			}
		})
	})
	t.Run("gửi sau khi đóng trả ErrClosed", func(t *testing.T) {
		m := NewMailbox(2)
		within(t, "Đóng rồi gửi", func() {
			m.Close()
			if err := m.Send("a"); !errors.Is(err, ErrClosed) {
				t.Errorf("Hộp đã đóng: muốn ErrClosed, nhận %v", err)
			}
		})
	})
	t.Run("đóng hai lần không panic", func(t *testing.T) {
		m := NewMailbox(1)
		within(t, "Close hai lần", func() {
			m.Close()
			m.Close()
		})
	})
	t.Run("gửi và đóng cùng lúc không panic", func(t *testing.T) {
		for range 200 {
			m := NewMailbox(4)
			var wg sync.WaitGroup
			for range 8 {
				wg.Add(1)
				go func() {
					defer wg.Done()
					defer func() {
						if p := recover(); p != nil {
							t.Errorf("Send hoặc Close panic khi chạy cùng lúc: %v", p)
						}
					}()
					for range 3 {
						if err := m.Send("x"); errors.Is(err, ErrClosed) {
							return
						}
					}
					m.Close()
				}()
			}
			within(t, "Nhiều goroutine", wg.Wait)
			if t.Failed() {
				return
			}
		}
	})
}
