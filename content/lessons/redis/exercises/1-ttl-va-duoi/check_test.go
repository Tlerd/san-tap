package exercise

import (
	"testing"
	"time"
)

type clock struct{ t time.Time }

func (c *clock) now() time.Time { return c.t }

func setup(max int) (*Store, *clock) {
	c := &clock{time.Unix(1000, 0)}
	return NewStore(max, c.now), c
}

func has(s *Store, key string) bool {
	_, ok := s.Get(key)
	return ok
}

func TestStore(t *testing.T) {
	t.Run("key quá hạn coi như không có", func(t *testing.T) {
		s, c := setup(10)
		s.Set("hold", "An", 10*time.Minute)
		c.t = c.t.Add(10*time.Minute - time.Second)
		if v, ok := s.Get("hold"); !ok || v != "An" {
			t.Errorf("Trước hạn 1 giây muốn còn An, nhận %q %v", v, ok)
		}
		c.t = c.t.Add(time.Second)
		if has(s, "hold") || s.Len() != 0 {
			t.Errorf("Đúng mốc hạn muốn mất key, còn Len=%d", s.Len())
		}
	})

	t.Run("Incr giữ nguyên hạn còn Set bỏ hạn", func(t *testing.T) {
		s, c := setup(10)
		s.Set("views", "5", time.Minute)
		if n, err := s.Incr("views"); err != nil || n != 6 {
			t.Fatalf("Incr 5 muốn 6, nhận %d %v", n, err)
		}
		s.Set("name", "a", time.Minute)
		s.Set("name", "b", 0)
		c.t = c.t.Add(time.Hour)
		if has(s, "views") {
			t.Error("Incr đã xóa mất TTL: key sống mãi")
		}
		if !has(s, "name") {
			t.Error("Set ghi đè với ttl=0 phải bỏ hạn cũ")
		}
	})

	t.Run("Incr key mới bằng 1, giá trị chữ thì lỗi", func(t *testing.T) {
		s, _ := setup(10)
		if n, err := s.Incr("x"); err != nil || n != 1 {
			t.Errorf("Muốn 1, nhận %d %v", n, err)
		}
		s.Set("y", "abc", 0)
		if _, err := s.Incr("y"); err == nil {
			t.Error("Incr giá trị chữ phải trả lỗi")
		}
	})

	t.Run("đầy thì đuổi key lâu chưa dùng nhất", func(t *testing.T) {
		s, _ := setup(3)
		s.Set("a", "1", 0)
		s.Set("b", "1", 0)
		s.Set("c", "1", 0)
		s.Get("a")
		s.Incr("b")
		s.Set("d", "1", 0)
		if has(s, "c") || !has(s, "a") || !has(s, "b") || !has(s, "d") {
			t.Error("Muốn đuổi c (lâu chưa dùng nhất) và giữ a, b, d")
		}
	})

	t.Run("bỏ key quá hạn trước khi đuổi key còn sống", func(t *testing.T) {
		s, c := setup(3)
		s.Set("keep", "1", 0)
		s.Set("tmp", "1", time.Second)
		s.Set("other", "1", 0)
		c.t = c.t.Add(time.Minute)
		s.Set("new", "1", 0)
		if !has(s, "keep") {
			t.Error("Đang có key quá hạn mà lại đuổi key còn sống")
		}
		if s.Len() != 3 {
			t.Errorf("Muốn 3 key sống, nhận %d", s.Len())
		}
	})

	t.Run("ghi đè khi đầy không đuổi ai", func(t *testing.T) {
		s, _ := setup(2)
		s.Set("a", "1", 0)
		s.Set("b", "1", 0)
		s.Set("b", "2", 0)
		if !has(s, "a") {
			t.Error("Ghi đè key đang có thì không cần chỗ mới, a phải còn")
		}
	})
}
