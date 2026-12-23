package exercise

import (
	"errors"
	"slices"
	"sync"
	"testing"
	"time"
)

type slowRoster struct {
	mu  sync.Mutex
	ids []int
}

func (r *slowRoster) Players() []int {
	r.mu.Lock()
	out := slices.Clone(r.ids)
	r.mu.Unlock()
	time.Sleep(time.Millisecond) // khoảng hở cho người khác chen vào
	return out
}

func (r *slowRoster) Add(id int) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.ids = append(r.ids, id)
}

// crowd cho nhiều goroutine cùng Join và đếm kết quả.
func crowd(m *Match, n int, id func(i int) int) []error {
	errs := make([]error, n)
	var wg sync.WaitGroup
	start := make(chan struct{})
	for i := range n {
		wg.Go(func() {
			<-start
			errs[i] = m.Join(id(i))
		})
	}
	close(start)
	wg.Wait()
	return errs
}

func count(errs []error, target error) int {
	n := 0
	for _, err := range errs {
		if errors.Is(err, target) {
			n++
		}
	}
	return n
}

func TestJoin(t *testing.T) {
	t.Run("50 người xin vào trận 4 chỗ", func(t *testing.T) {
		r := &slowRoster{}
		var mu sync.Mutex
		sent := 0
		m := NewMatch(4, r, func(int) { mu.Lock(); sent++; mu.Unlock() })
		errs := crowd(m, 50, func(i int) int { return i + 1 })
		if ok := count(errs, nil); ok != 4 || len(r.ids) != 4 || count(errs, ErrFull) != 46 {
			t.Errorf("Muốn 4 người vào và 46 ErrFull, nhận %d người, %d dòng. Kiểm tra và ghi phải chung một lần khóa", ok, len(r.ids))
		}
		if sent != 4 {
			t.Errorf("Muốn 4 tin nhắn, nhận %d", sent)
		}
	})
	t.Run("một người bấm 20 lần", func(t *testing.T) {
		r := &slowRoster{}
		m := NewMatch(4, r, func(int) {})
		errs := crowd(m, 20, func(int) int { return 7 })
		if count(errs, nil) != 1 || count(errs, ErrJoined) != 19 || len(r.ids) != 1 {
			t.Errorf("Muốn 1 lần được và 19 ErrJoined, nhận %d được, %d dòng", count(errs, nil), len(r.ids))
		}
	})
	t.Run("người đã vào trận đầy nhận ErrJoined", func(t *testing.T) {
		m := NewMatch(1, &slowRoster{}, func(int) {})
		_ = m.Join(1)
		if err := m.Join(1); !errors.Is(err, ErrJoined) {
			t.Errorf("Người trong trận bấm lại: muốn ErrJoined, nhận %v", err)
		}
		if err := m.Join(2); !errors.Is(err, ErrFull) {
			t.Errorf("Người mới: muốn ErrFull, nhận %v", err)
		}
	})
	t.Run("tin nhắn kẹt không chặn người khác", func(t *testing.T) {
		gate := make(chan struct{})
		stuck := make(chan struct{})
		m := NewMatch(4, &slowRoster{}, func(id int) {
			if id == 1 {
				close(stuck)
				<-gate
			}
		})
		done1 := make(chan struct{})
		go func() { _ = m.Join(1); close(done1) }()
		select {
		case <-stuck:
		case <-time.After(500 * time.Millisecond):
			t.Fatal("Người đầu vào trận thành công mà notify không được gọi")
		}
		done2 := make(chan error, 1)
		go func() { done2 <- m.Join(2) }()
		select {
		case err := <-done2:
			if err != nil {
				t.Errorf("Người thứ hai phải vào được, nhận %v", err)
			}
		case <-time.After(500 * time.Millisecond):
			t.Error("Người thứ hai bị kẹt vì tin nhắn của người đầu. Đừng gọi notify khi đang giữ khóa")
		}
		close(gate)
		<-done1
	})
}
