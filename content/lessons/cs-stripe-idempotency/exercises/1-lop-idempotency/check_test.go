package exercise

import (
	"errors"
	"strings"
	"testing"
	"time"
)

func ok() error  { return nil }
func bad() error { return errors.New("thiếu court_id") }

type gateway struct{ calls, status int }

func (g *gateway) exec() Response {
	g.calls++
	return Response{g.status, "lần " + strings.Repeat("I", g.calls)}
}

func setup() (*Layer, *gateway, *time.Time) {
	clock := time.Date(2026, 1, 1, 8, 0, 0, 0, time.UTC)
	return NewLayer(func() time.Time { return clock }), &gateway{status: 200}, &clock
}

func TestLayer(t *testing.T) {
	t.Run("gửi lại nhận đúng kết quả cũ, chỉ chạy một lần", func(t *testing.T) {
		l, g, _ := setup()
		a := l.Do("an", "k1", "200000", ok, g.exec)
		b := l.Do("an", "k1", "200000", ok, g.exec)
		if a != b || g.calls != 1 {
			t.Errorf("Muốn cùng response và 1 lần chạy, nhận %v, %v, %d lần", a, b, g.calls)
		}
	})
	t.Run("lỗi 500 cũng được lưu", func(t *testing.T) {
		l, g, _ := setup()
		g.status = 500
		l.Do("an", "k1", "200000", ok, g.exec)
		g.status = 200
		if r := l.Do("an", "k1", "200000", ok, g.exec); r.Status != 500 || g.calls != 1 {
			t.Errorf("500 sau khi đã chạy phải được trả lại, nhận status %d, %d lần chạy", r.Status, g.calls)
		}
	})
	t.Run("validate lỗi thì không lưu", func(t *testing.T) {
		l, g, _ := setup()
		if r := l.Do("an", "k1", "x", bad, g.exec); r.Status != 400 || g.calls != 0 {
			t.Errorf("Muốn 400 và không chạy, nhận %d, %d lần", r.Status, g.calls)
		}
		if r := l.Do("an", "k1", "200000", ok, g.exec); r.Status != 200 {
			t.Errorf("Sửa tham số rồi gửi lại cùng key phải chạy được, nhận %d", r.Status)
		}
	})
	t.Run("cùng key khác tham số là 422", func(t *testing.T) {
		l, g, _ := setup()
		l.Do("an", "k1", "200000", ok, g.exec)
		if r := l.Do("an", "k1", "300000", ok, g.exec); r.Status != 422 || g.calls != 1 {
			t.Errorf("Muốn 422 và không chạy thêm, nhận %d, %d lần", r.Status, g.calls)
		}
	})
	t.Run("key thuộc về từng tài khoản", func(t *testing.T) {
		l, g, _ := setup()
		l.Do("an", "k1", "200000", ok, g.exec)
		if r := l.Do("binh", "k1", "300000", ok, g.exec); r.Status != 200 || g.calls != 2 {
			t.Errorf("Key của An không được ảnh hưởng Bình, nhận %d, %d lần", r.Status, g.calls)
		}
	})
	t.Run("request trùng lúc đang chạy nhận 409 và không bị kẹt", func(t *testing.T) {
		l, g, _ := setup()
		var inner Response
		done := make(chan struct{})
		go func() {
			defer close(done)
			l.Do("an", "k1", "200000", ok, func() Response {
				inner = l.Do("an", "k1", "200000", ok, g.exec)
				return Response{200, "ngoài"}
			})
		}()
		select {
		case <-done:
		case <-time.After(time.Second):
			t.Fatal("Bị kẹt: đừng giữ mutex khi đang chạy exec")
		}
		if inner.Status != 409 || g.calls != 0 {
			t.Errorf("Muốn 409 và không chạy lần hai, nhận %d, %d lần", inner.Status, g.calls)
		}
	})
	t.Run("sau 24 giờ key được coi là mới", func(t *testing.T) {
		l, g, clock := setup()
		l.Do("an", "k1", "200000", ok, g.exec)
		*clock = clock.Add(23 * time.Hour)
		l.Do("an", "k1", "200000", ok, g.exec)
		if g.calls != 1 {
			t.Fatalf("23 giờ vẫn còn hạn, đã chạy %d lần", g.calls)
		}
		*clock = clock.Add(time.Hour)
		l.Do("an", "k1", "200000", ok, g.exec)
		if g.calls != 2 {
			t.Errorf("Đủ 24 giờ phải chạy như mới, đã chạy %d lần", g.calls)
		}
	})
	t.Run("key rỗng không lưu, key 256 ký tự bị từ chối", func(t *testing.T) {
		l, g, _ := setup()
		l.Do("an", "", "x", ok, g.exec)
		l.Do("an", "", "x", ok, g.exec)
		if g.calls != 2 {
			t.Errorf("Không có key thì mỗi lần là một request mới, đã chạy %d lần", g.calls)
		}
		if r := l.Do("an", strings.Repeat("k", 256), "x", ok, g.exec); r.Status != 400 {
			t.Errorf("Key 256 ký tự muốn 400, nhận %d", r.Status)
		}
	})
}
