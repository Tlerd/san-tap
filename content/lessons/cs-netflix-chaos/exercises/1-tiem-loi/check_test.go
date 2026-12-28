package exercise

import (
	"errors"
	"sync"
	"testing"
)

func yes() bool      { return true }
func all(int) bool   { return true }
func even(u int) bool { return u%2 == 0 }

func pattern(seed uint64, mixOutside bool) string {
	in := New(Config{Rate: 0.5, Seed: seed, Enabled: yes, InGroup: even}, func(int) error { return nil })
	out := ""
	for n := range 64 {
		if mixOutside {
			_ = in.Call(2*n + 1)
		}
		if in.Call(2*n) != nil {
			out += "x"
		} else {
			out += "."
		}
	}
	return out
}

func TestChaos(t *testing.T) {
	t.Run("lỗi được tiêm thì không gọi dịch vụ thật", func(t *testing.T) {
		calls := 0
		in := New(Config{Rate: 1, Seed: 1, Enabled: yes, InGroup: all}, func(int) error { calls++; return nil })
		for range 10 {
			if err := in.Call(1); !errors.Is(err, ErrInjected) {
				t.Fatalf("Rate 1 phải luôn trả ErrInjected, nhận %v", err)
			}
		}
		if calls != 0 {
			t.Errorf("Tiêm lỗi thì không được gọi next, nhưng đã gọi %d lần (tác dụng phụ vẫn xảy ra)", calls)
		}
		if in.Injected() != 10 {
			t.Errorf("Injected phải là 10, nhận %d", in.Injected())
		}
	})

	t.Run("tắt công tắc là dừng ngay", func(t *testing.T) {
		on := true
		in := New(Config{Rate: 1, Seed: 1, Enabled: func() bool { return on }, InGroup: all}, func(int) error { return nil })
		_ = in.Call(1)
		on = false
		if err := in.Call(1); err != nil {
			t.Errorf("Đã tắt công tắc thì lời gọi kế tiếp phải đi thẳng, nhận %v", err)
		}
	})

	t.Run("người ngoài nhóm thí nghiệm không bị gì", func(t *testing.T) {
		in := New(Config{Rate: 1, Seed: 1, Enabled: yes, InGroup: even}, func(int) error { return nil })
		if err := in.Call(3); err != nil {
			t.Errorf("User 3 ngoài nhóm, muốn nil, nhận %v", err)
		}
	})

	t.Run("cùng seed thì lặp lại được, khác seed thì khác", func(t *testing.T) {
		a, b, c := pattern(7, false), pattern(7, false), pattern(8, false)
		if a != b {
			t.Errorf("Cùng seed 7 phải ra cùng chuỗi:\n%s\n%s", a, b)
		}
		if a == c {
			t.Errorf("Seed 7 và 8 phải ra chuỗi khác nhau, cùng nhận %s", a)
		}
	})

	t.Run("người ngoài nhóm không làm lệch chuỗi lỗi", func(t *testing.T) {
		if a, b := pattern(7, false), pattern(7, true); a != b {
			t.Errorf("Lời gọi ngoài nhóm không được rút số ngẫu nhiên:\n%s\n%s", a, b)
		}
	})

	t.Run("rate 0,2 tiêm khoảng một phần năm, kể cả khi gọi đồng thời", func(t *testing.T) {
		in := New(Config{Rate: 0.2, Seed: 3, Enabled: yes, InGroup: all}, func(int) error { return nil })
		var wg sync.WaitGroup
		for range 100 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				for range 100 {
					_ = in.Call(1)
				}
			}()
		}
		wg.Wait()
		if n := in.Injected(); n < 1800 || n > 2200 {
			t.Errorf("10.000 lời gọi với rate 0,2: muốn khoảng 2000 lỗi, nhận %d", n)
		}
	})
}
