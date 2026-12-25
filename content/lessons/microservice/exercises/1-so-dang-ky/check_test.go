package exercise

import (
	"slices"
	"sync"
	"testing"
	"time"
)

func setup() (*Registry, *time.Time) {
	clock := time.Date(2026, 1, 1, 19, 0, 0, 0, time.UTC)
	r := NewRegistry(10*time.Second, func() time.Time { return clock })
	return r, &clock
}

func picks(r *Registry, n int) []string {
	var out []string
	for range n {
		a, _ := r.Pick("booking")
		out = append(out, a)
	}
	return out
}

func TestRegistry(t *testing.T) {
	t.Run("chia đều các instance còn sống", func(t *testing.T) {
		r, _ := setup()
		for _, a := range []string{"c", "a", "b"} {
			r.Heartbeat("booking", a)
		}
		if got := picks(r, 4); !slices.Equal(got, []string{"a", "b", "c", "a"}) {
			t.Errorf("Muốn [a b c a], nhận %v", got)
		}
	})

	t.Run("quá hạn heartbeat thì không được chọn", func(t *testing.T) {
		r, clock := setup()
		r.Heartbeat("booking", "a")
		r.Heartbeat("booking", "b")
		*clock = clock.Add(6 * time.Second)
		r.Heartbeat("booking", "b")
		*clock = clock.Add(4 * time.Second)
		if got := picks(r, 3); !slices.Equal(got, []string{"b", "b", "b"}) {
			t.Errorf("a im lặng đúng 10 giây là hết hạn, muốn chỉ b, nhận %v", got)
		}
		*clock = clock.Add(time.Hour)
		if a, ok := r.Pick("booking"); ok || a != "" {
			t.Errorf("Không còn ai sống, muốn \"\", false, nhận %q, %v", a, ok)
		}
	})

	t.Run("một instance chết không làm instance khác mất lượt", func(t *testing.T) {
		r, _ := setup()
		for _, a := range []string{"a", "b", "c"} {
			r.Heartbeat("booking", a)
		}
		picks(r, 2)
		r.Deregister("booking", "a")
		if got := picks(r, 3); !slices.Equal(got, []string{"c", "b", "c"}) {
			t.Errorf("Vừa trả b, gạch a: muốn [c b c], nhận %v", got)
		}
	})

	t.Run("nhiều goroutine cùng gọi", func(t *testing.T) {
		r, _ := setup()
		var wg sync.WaitGroup
		for range 20 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				for range 200 {
					r.Heartbeat("booking", "a")
					r.Pick("booking")
				}
			}()
		}
		wg.Wait()
	})
}
