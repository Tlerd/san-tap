package exercise

import (
	"errors"
	"testing"
	"time"
)

var (
	secret = []byte("bí mật chỉ server biết")
	t0     = time.Date(2026, 12, 26, 9, 0, 0, 0, time.UTC)
	base   = Grant{"courts/9/a1.jpg", "image/jpeg", 1000, t0.Add(5 * time.Minute)}
	file   = Upload{"courts/9/a1.jpg", "image/jpeg", 800}
)

func TestUpload(t *testing.T) {
	sig := Sign(secret, base)

	t.Run("lượt tải đúng được nhận", func(t *testing.T) {
		if err := Accept(secret, base, sig, file, t0); err != nil {
			t.Errorf("Muốn nil, nhận %v", err)
		}
		full := file
		full.Size = base.MaxSize
		if err := Accept(secret, base, sig, full, t0); err != nil {
			t.Errorf("Đúng bằng MaxSize vẫn hợp lệ, nhận %v", err)
		}
	})

	t.Run("sửa bất kỳ field nào cũng làm chữ ký sai", func(t *testing.T) {
		for name, edit := range map[string]func(*Grant){
			"khóa": func(g *Grant) { g.Key = "courts/1/a1.jpg" },
			"loại": func(g *Grant) { g.ContentType = "text/html" },
			"cỡ":   func(g *Grant) { g.MaxSize = 1 << 30 },
			"hạn":  func(g *Grant) { g.Expires = t0.Add(1000 * time.Hour) },
		} {
			g := base
			edit(&g)
			up := Upload{g.Key, g.ContentType, 800}
			if err := Accept(secret, g, sig, up, t0); !errors.Is(err, ErrSignature) {
				t.Errorf("Client sửa %s mà vẫn được nhận (%v). Field đó chưa nằm trong chuỗi ký", name, err)
			}
		}
	})

	t.Run("ranh giới giữa các field không được nhập nhằng", func(t *testing.T) {
		a, b := base, base
		a.Key, a.ContentType = "x/ab", "c"
		b.Key, b.ContentType = "x/a", "bc"
		if Sign(secret, a) == Sign(secret, b) {
			t.Error("Ghép chuỗi trần làm hai Grant khác nhau có cùng chữ ký. Thêm dấu phân cách")
		}
	})

	t.Run("khóa bí mật khác thì không dùng được", func(t *testing.T) {
		if err := Accept(secret, base, Sign([]byte("đoán"), base), file, t0); !errors.Is(err, ErrSignature) {
			t.Errorf("Muốn ErrSignature, nhận %v", err)
		}
	})

	t.Run("hết hạn đúng tại mốc hạn", func(t *testing.T) {
		if err := Accept(secret, base, sig, file, base.Expires); !errors.Is(err, ErrExpired) {
			t.Errorf("Tại đúng Expires muốn ErrExpired, nhận %v", err)
		}
	})

	t.Run("file khác với phép đã cấp bị từ chối", func(t *testing.T) {
		for _, c := range []struct {
			up   Upload
			want error
		}{
			{Upload{"courts/1/x.jpg", "image/jpeg", 800}, ErrMismatch},
			{Upload{base.Key, "text/html", 800}, ErrMismatch},
			{Upload{base.Key, "image/jpeg", 1001}, ErrSize},
			{Upload{base.Key, "image/jpeg", 0}, ErrSize},
		} {
			if err := Accept(secret, base, sig, c.up, t0); !errors.Is(err, c.want) {
				t.Errorf("Tải %+v: muốn %v, nhận %v. Chữ ký đúng chưa đủ, phải so file thật với phép", c.up, c.want, err)
			}
		}
	})
}
