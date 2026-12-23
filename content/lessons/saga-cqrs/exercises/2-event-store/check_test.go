package exercise

import (
	"errors"
	"sync"
	"testing"
	"time"
)

var t0 = time.Date(2026, 1, 4, 9, 0, 0, 0, time.UTC)

// race chen một lệnh khác vào ngay sau lần Load đầu tiên.
type race struct {
	*MemStore
	other func()
}

func (r *race) Load(id string) ([]Event, int) {
	events, version := r.MemStore.Load(id)
	if f := r.other; f != nil {
		r.other = nil
		f()
	}
	return events, version
}

func wallet(amount int) *MemStore {
	s := NewMemStore()
	s.Append("an", 0, Event{TopUp, amount, t0})
	return s
}

func balance(s *MemStore) int {
	events, _ := s.Load("an")
	return BalanceAt(events, t0.Add(24*time.Hour))
}

func TestWallet(t *testing.T) {
	t.Run("expected version sai thì từ chối và không ghi", func(t *testing.T) {
		s := wallet(500)
		if err := s.Append("an", 0, Event{Spent, 100, t0}); !errors.Is(err, ErrConflict) {
			t.Fatalf("Stream đã có 1 sự kiện, ghi với expected 0 phải trả ErrConflict, nhận %v", err)
		}
		if _, v := s.Load("an"); v != 1 {
			t.Fatalf("Bị từ chối thì không được ghi, stream có %d sự kiện", v)
		}
	})
	t.Run("số dư tại một thời điểm", func(t *testing.T) {
		events := []Event{{TopUp, 500, t0}, {Spent, 200, t0.Add(time.Hour)}, {TopUp, 50, t0.Add(2 * time.Hour)}}
		if got := BalanceAt(events, t0.Add(time.Hour)); got != 300 {
			t.Fatalf("Lúc 10:00 đã nạp 500 và chi 200: muốn 300, nhận %d", got)
		}
		if got := BalanceAt(events, t0.Add(30*time.Minute)); got != 500 {
			t.Fatalf("Lúc 9:30 chưa chi gì: muốn 500, nhận %d", got)
		}
	})
	t.Run("không đủ tiền thì không ghi", func(t *testing.T) {
		s := wallet(100)
		if err := Spend(s, "an", 101, t0); !errors.Is(err, ErrInsufficient) || balance(s) != 100 {
			t.Fatalf("Muốn ErrInsufficient và số dư còn 100, nhận %v, số dư %d", err, balance(s))
		}
		if err := Spend(s, "an", 100, t0); err != nil || balance(s) != 0 {
			t.Fatalf("Chi đúng bằng số dư phải được, nhận %v, số dư %d", err, balance(s))
		}
	})
	t.Run("có lệnh khác chi trước thì phải quyết định lại", func(t *testing.T) {
		s := wallet(300)
		r := &race{MemStore: s}
		r.other = func() { s.Append("an", 1, Event{Spent, 200, t0}) }
		if err := Spend(r, "an", 200, t0); !errors.Is(err, ErrInsufficient) {
			t.Fatalf("Số dư chỉ còn 100 sau lệnh chen vào: muốn ErrInsufficient, nhận %v", err)
		}
		if got := balance(s); got != 100 {
			t.Fatalf("Số dư phải là 100, nhận %d", got)
		}
	})
	t.Run("xung đột nhưng vẫn đủ tiền thì ghi được sau khi đọc lại", func(t *testing.T) {
		s := wallet(300)
		r := &race{MemStore: s}
		r.other = func() { s.Append("an", 1, Event{TopUp, 10, t0}) }
		if err := Spend(r, "an", 200, t0); err != nil || balance(s) != 110 {
			t.Fatalf("Muốn thử lại và thành công, số dư 110, nhận %v, số dư %d", err, balance(s))
		}
	})
	t.Run("50 lệnh chi cùng lúc, chỉ 20 lệnh được", func(t *testing.T) {
		s := wallet(200)
		var wg sync.WaitGroup
		var mu sync.Mutex
		ok := 0
		for range 50 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				err := Spend(s, "an", 10, t0)
				if err == nil {
					mu.Lock()
					ok++
					mu.Unlock()
				} else if !errors.Is(err, ErrInsufficient) {
					t.Errorf("Chỉ được trả nil hoặc ErrInsufficient, nhận %v", err)
				}
			}()
		}
		wg.Wait()
		if ok != 20 || balance(s) != 0 {
			t.Fatalf("Ví 200, mỗi lệnh 10: muốn 20 lệnh được và số dư 0, nhận %d lệnh, số dư %d", ok, balance(s))
		}
	})
}
