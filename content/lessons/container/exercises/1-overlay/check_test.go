package exercise

import (
	"slices"
	"testing"
)

func image() []Layer {
	return []Layer{
		{"/bin/sh": "sh", "/etc/app.conf": "base"},
		{"/app/server": "v1", "/etc/app.conf": "prod"},
	}
}

func want(t *testing.T, c *Container, path, data string) {
	t.Helper()
	got, ok := c.Read(path)
	if !ok || got != data {
		t.Errorf("Read(%q): muốn %q, nhận %q (có file: %v)", path, data, got, ok)
	}
}

func gone(t *testing.T, c *Container, path string) {
	t.Helper()
	if got, ok := c.Read(path); ok {
		t.Errorf("Read(%q): file đã xóa vẫn hiện ra với nội dung %q. Xóa phải để lại whiteout che các lớp dưới.", path, got)
	}
}

func TestOverlay(t *testing.T) {
	t.Run("đọc qua mọi lớp, lớp trên thắng", func(t *testing.T) {
		c := NewContainer(image())
		want(t, c, "/bin/sh", "sh")
		want(t, c, "/etc/app.conf", "prod")
	})
	t.Run("ghi không làm bẩn image và container khác", func(t *testing.T) {
		img := image()
		a, b := NewContainer(img), NewContainer(img)
		a.Write("/etc/app.conf", "của A")
		a.Write("/tmp/booking.log", "sân 3")
		want(t, a, "/etc/app.conf", "của A")
		want(t, b, "/etc/app.conf", "prod")
		gone(t, b, "/tmp/booking.log")
		if img[1]["/etc/app.conf"] != "prod" || len(img[1]) != 2 {
			t.Errorf("layer của image đã bị sửa: %v. Image chỉ đọc, hãy ghi vào lớp riêng của container.", img[1])
		}
	})
	t.Run("xóa file của image chỉ che nó trong container này", func(t *testing.T) {
		img := image()
		a, b := NewContainer(img), NewContainer(img)
		if !a.Delete("/bin/sh") {
			t.Error("Delete(/bin/sh): muốn true vì file đang thấy được")
		}
		gone(t, a, "/bin/sh")
		want(t, b, "/bin/sh", "sh")
		if a.Delete("/bin/sh") || a.Delete("/khong/co") {
			t.Error("Delete file không thấy được phải trả false")
		}
	})
	t.Run("file đã sửa rồi xóa không được sống lại", func(t *testing.T) {
		c := NewContainer(image())
		c.Write("/etc/app.conf", "mới")
		c.Delete("/etc/app.conf")
		gone(t, c, "/etc/app.conf")
		c.Write("/etc/app.conf", "lại")
		want(t, c, "/etc/app.conf", "lại")
	})
	t.Run("List chỉ liệt kê file thấy được, không trùng", func(t *testing.T) {
		c := NewContainer(image())
		c.Write("/tmp/x", "1")
		c.Write("/app/server", "v2")
		c.Delete("/bin/sh")
		got, exp := c.List(), []string{"/app/server", "/etc/app.conf", "/tmp/x"}
		if !slices.Equal(got, exp) {
			t.Errorf("List: muốn %v, nhận %v", exp, got)
		}
	})
}
