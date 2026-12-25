package exercise

import "testing"

func want(t *testing.T, c *Cache, key, value string, ok bool, hint string) {
	t.Helper()
	if v, got := c.Get(key); got != ok || v != value {
		t.Errorf("Get(%q): muốn %q, %v. Nhận %q, %v. %s", key, value, ok, v, got, hint)
	}
}

func TestCache(t *testing.T) {
	t.Run("đọc lại được thứ đã ghi", func(t *testing.T) {
		c := New(2)
		c.Put("s1", "Sân 1")
		want(t, c, "s1", "Sân 1", true, "")
		want(t, c, "x", "", false, "khóa chưa có")
	})
	t.Run("đầy thì bỏ khóa cũ nhất", func(t *testing.T) {
		c := New(2)
		c.Put("a", "1")
		c.Put("b", "2")
		c.Put("c", "3")
		want(t, c, "a", "", false, "a cũ nhất")
		want(t, c, "b", "2", true, "")
		want(t, c, "c", "3", true, "")
	})
	t.Run("Get làm khóa thành mới dùng", func(t *testing.T) {
		c := New(2)
		c.Put("a", "1")
		c.Put("b", "2")
		c.Get("a")
		c.Put("c", "3")
		want(t, c, "a", "1", true, "vừa đọc a nên phải bỏ b. Quên MoveToFront trong Get thì thành FIFO")
		want(t, c, "b", "", false, "")
	})
	t.Run("ghi lại khóa cũ thì cập nhật chứ không thêm", func(t *testing.T) {
		c := New(2)
		c.Put("a", "1")
		c.Put("b", "2")
		c.Put("a", "mới")
		if c.Len() != 2 {
			t.Errorf("Len: muốn 2, nhận %d. Ghi lại khóa đã có không được thêm phần tử", c.Len())
		}
		c.Put("c", "3")
		want(t, c, "a", "mới", true, "Put cũng tính là dùng")
		want(t, c, "b", "", false, "b cũ nhất sau khi ghi lại a")
	})
	t.Run("sức chứa 1", func(t *testing.T) {
		c := New(1)
		c.Put("a", "1")
		c.Put("b", "2")
		want(t, c, "a", "", false, "")
		want(t, c, "b", "2", true, "")
		if c.Len() != 1 {
			t.Errorf("Len: muốn 1, nhận %d", c.Len())
		}
	})
}
