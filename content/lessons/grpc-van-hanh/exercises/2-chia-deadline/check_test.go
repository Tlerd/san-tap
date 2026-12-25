package exercise

import (
	"context"
	"errors"
	"testing"
	"time"
)

func left(t *testing.T, ctx context.Context) time.Duration {
	t.Helper()
	d, ok := ctx.Deadline()
	if !ok {
		t.Error("chặng nhận context không có deadline")
		return 0
	}
	return time.Until(d)
}

func TestRun(t *testing.T) {
	t.Run("giữ deadline ngắn hơn của người gọi", func(t *testing.T) {
		ctx, cancel := context.WithTimeout(context.Background(), 200*time.Millisecond)
		defer cancel()
		var got time.Duration
		_ = Run(ctx, 10*time.Second, []Step{{Name: "gia", Cap: 5 * time.Second, Call: func(c context.Context) error { got = left(t, c); return nil }}})
		if got <= 0 || got > 200*time.Millisecond {
			t.Errorf("người gọi chỉ cho 200ms, chặng nhận %v", got)
		}
	})
	t.Run("không có deadline thì cả chuỗi dùng chung một mặc định", func(t *testing.T) {
		var second time.Duration
		_ = Run(context.Background(), 300*time.Millisecond, []Step{
			{Name: "gia", Call: func(c context.Context) error { time.Sleep(80 * time.Millisecond); return nil }},
			{Name: "giu cho", Call: func(c context.Context) error { second = left(t, c); return nil }},
		})
		if second <= 0 || second > 225*time.Millisecond {
			t.Errorf("chặng 1 đã tiêu 80ms trong 300ms, chặng 2 phải còn khoảng 220ms, nhận %v", second)
		}
	})
	t.Run("trần riêng của chặng được áp", func(t *testing.T) {
		var got time.Duration
		_ = Run(context.Background(), 10*time.Second, []Step{{Name: "gia", Cap: 100 * time.Millisecond, Call: func(c context.Context) error { got = left(t, c); return nil }}})
		if got <= 0 || got > 100*time.Millisecond {
			t.Errorf("chặng có Cap 100ms, nhận %v", got)
		}
	})
	t.Run("còn quá ít thì không gọi chặng sau", func(t *testing.T) {
		called := false
		err := Run(context.Background(), 150*time.Millisecond, []Step{
			{Name: "gia", Call: func(context.Context) error { time.Sleep(60 * time.Millisecond); return nil }},
			{Name: "ghi don", Min: 120 * time.Millisecond, Call: func(context.Context) error { called = true; return nil }},
		})
		if called || !errors.Is(err, ErrNoBudget) {
			t.Errorf("còn khoảng 90ms mà cần 120ms: muốn ErrNoBudget và không gọi, nhận err=%v, đã gọi=%v", err, called)
		}
	})
	t.Run("người gọi đã hủy thì không gọi gì", func(t *testing.T) {
		ctx, cancel := context.WithCancel(context.Background())
		cancel()
		called := false
		err := Run(ctx, time.Second, []Step{{Name: "gia", Call: func(context.Context) error { called = true; return nil }}})
		if called || !errors.Is(err, context.Canceled) {
			t.Errorf("muốn context.Canceled và không gọi, nhận err=%v, đã gọi=%v", err, called)
		}
	})
	t.Run("lỗi dừng chuỗi và không gọi lại", func(t *testing.T) {
		boom := errors.New("het cho")
		first, second := 0, 0
		err := Run(context.Background(), time.Second, []Step{
			{Name: "giu cho", Call: func(context.Context) error { first++; return boom }},
			{Name: "ghi don", Call: func(context.Context) error { second++; return nil }},
		})
		if !errors.Is(err, boom) || first != 1 || second != 0 {
			t.Errorf("muốn lỗi bọc lỗi gốc, 1 lần gọi, không chạy tiếp; nhận err=%v, lần=%d, chặng sau=%d", err, first, second)
		}
	})
	t.Run("context của chặng được hủy ngay khi chặng xong", func(t *testing.T) {
		var saved context.Context
		var seen error
		_ = Run(context.Background(), time.Second, []Step{
			{Name: "gia", Call: func(c context.Context) error { saved = c; return nil }},
			{Name: "ghi don", Call: func(context.Context) error { seen = saved.Err(); return nil }},
		})
		if seen == nil {
			t.Error("sang chặng 2 mà context chặng 1 còn sống: hãy gọi cancel ngay sau mỗi chặng")
		}
	})
}
