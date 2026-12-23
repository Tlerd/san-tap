package exercise

import "testing"

func TestCache(t *testing.T) {
	t.Run("giá đổi giữa lúc đang nạp thì bản cũ không ở lại", func(t *testing.T) {
		c := NewCache()
		price, version := "99k", 7
		ReadThrough(c, "court:7", func() (string, int) {
			old, oldVersion := price, version
			// người sửa commit và invalidate đúng lúc này
			price, version = "149k", 8
			c.Invalidate("court:7", 8)
			return old, oldVersion
		})
		if v, ok := c.Get("court:7"); ok {
			t.Fatalf("Cache đang giữ %q sau khi giá đã đổi. Bản version 7 đến muộn phải bị từ chối", v)
		}
		got := ReadThrough(c, "court:7", func() (string, int) { return price, version })
		if v, ok := c.Get("court:7"); got != "149k" || !ok || v != "149k" {
			t.Fatalf("Lượt đọc kế tiếp phải nạp được 149k (cùng version với tombstone), nhận %q, trong cache %q", got, v)
		}
	})
	t.Run("tombstone được tính là miss", func(t *testing.T) {
		c := NewCache()
		c.Invalidate("k", 3)
		if v, ok := c.Get("k"); ok {
			t.Fatalf("Sau Invalidate, Get phải báo không có, nhận %q, true", v)
		}
	})
	t.Run("hai lần nạp đến ngược thứ tự", func(t *testing.T) {
		c := NewCache()
		if !c.SetIfNewer("k", "mới", 5) {
			t.Fatal("Ghi vào key trống phải thành công")
		}
		if c.SetIfNewer("k", "cũ", 4) {
			t.Fatal("version 4 đến sau version 5 phải bị từ chối")
		}
		if v, _ := c.Get("k"); v != "mới" {
			t.Fatalf("Cache phải còn bản version 5, nhận %q", v)
		}
	})
	t.Run("invalidate đến muộn không xóa bản mới hơn", func(t *testing.T) {
		c := NewCache()
		c.SetIfNewer("k", "bản 9", 9)
		c.Invalidate("k", 8)
		if v, ok := c.Get("k"); !ok || v != "bản 9" {
			t.Fatalf("Lệnh invalidate của version 8 không được xóa bản version 9, nhận %q, %v", v, ok)
		}
	})
	t.Run("tombstone từ chối bản cũ hơn nó", func(t *testing.T) {
		c := NewCache()
		c.SetIfNewer("k", "bản 1", 1)
		c.Invalidate("k", 2)
		if c.SetIfNewer("k", "bản 1", 1) {
			t.Fatal("Sau tombstone version 2, bản version 1 phải bị từ chối")
		}
	})
}
