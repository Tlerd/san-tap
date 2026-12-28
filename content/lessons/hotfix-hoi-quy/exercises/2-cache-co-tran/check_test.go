package exercise

import (
	"fmt"
	"sync"
	"testing"
)

func TestCache(t *testing.T) {
	calls := 0
	load := func(k string) string { calls++; return "kq-" + k }

	t.Run("không giữ quá trần", func(t *testing.T) {
		c := NewCache(3)
		for i := range 1000 {
			k := fmt.Sprint(i)
			if got := c.Get(k, load); got != "kq-"+k {
				t.Fatalf("Get(%q) trả %q", k, got)
			}
			if c.Len() > 3 {
				t.Fatalf("Trần là 3 mục, cache đang giữ %d", c.Len())
			}
		}
	})

	t.Run("có sẵn thì không gọi load", func(t *testing.T) {
		c := NewCache(3)
		calls = 0
		c.Get("a", load)
		c.Get("a", load)
		if calls != 1 {
			t.Errorf("Hỏi 'a' hai lần: muốn load 1 lần, nhận %d", calls)
		}
	})

	t.Run("đầy thì chỉ bỏ mục cũ nhất", func(t *testing.T) {
		c := NewCache(3)
		for _, k := range []string{"a", "b", "c", "d"} {
			c.Get(k, load)
		}
		calls = 0
		for _, k := range []string{"b", "c", "d"} {
			c.Get(k, load)
		}
		if calls != 0 || c.Len() != 3 {
			t.Errorf("Sau a,b,c,d thì b,c,d phải còn đủ: phải load lại %d lần, đang giữ %d mục. Đừng xóa sạch cache", calls, c.Len())
		}
		c.Get("a", load)
		if calls != 1 {
			t.Errorf("'a' cũ nhất phải đã bị bỏ")
		}
	})

	t.Run("trần bằng 0 thì không lưu", func(t *testing.T) {
		c := NewCache(0)
		calls = 0
		c.Get("a", load)
		c.Get("a", load)
		if calls != 2 || c.Len() != 0 {
			t.Errorf("Muốn load 2 lần và giữ 0 mục, nhận %d lần và %d mục", calls, c.Len())
		}
	})

	t.Run("nhiều goroutine cùng gọi", func(t *testing.T) {
		c := NewCache(5)
		var wg sync.WaitGroup
		for g := range 20 {
			wg.Go(func() {
				for i := range 50 {
					c.Get(fmt.Sprint(g, "-", i), func(k string) string { return k })
				}
			})
		}
		wg.Wait()
		if c.Len() != 5 {
			t.Errorf("Muốn giữ đúng 5 mục, nhận %d", c.Len())
		}
	})
}
