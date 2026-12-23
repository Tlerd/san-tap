package exercise

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"testing"
	"time"
)

type fake struct {
	now    time.Time
	sleeps []time.Duration
}

func (f *fake) config(attempts int) Config {
	return Config{
		MaxAttempts: attempts,
		Base:        time.Second,
		Cap:         4 * time.Second,
		Now:         func() time.Time { return f.now },
		Sleep: func(_ context.Context, d time.Duration) error {
			f.sleeps = append(f.sleeps, d)
			f.now = f.now.Add(d)
			return nil
		},
		Rand: func() float64 { return 0.5 },
	}
}

var errBusy = errors.New("503")

func failing(calls *int, after time.Duration) func(context.Context) error {
	return func(context.Context) error {
		*calls++
		return fmt.Errorf("gọi cổng: %w", &Retryable{After: after, Err: errBusy})
	}
}

func seconds(v ...float64) []time.Duration {
	var out []time.Duration
	for _, s := range v {
		out = append(out, time.Duration(s*float64(time.Second)))
	}
	return out
}

func TestDo(t *testing.T) {
	t.Run("backoff gấp đôi, có trần và nhân jitter", func(t *testing.T) {
		f := &fake{now: time.Now()}
		calls := 0
		err := Do(context.Background(), f.config(5), failing(&calls, 0))
		if calls != 5 || !errors.Is(err, errBusy) {
			t.Errorf("Muốn 5 lần gọi và lỗi cuối, nhận %d lần, %v", calls, err)
		}
		if want := seconds(0.5, 1, 2, 2); !slices.Equal(f.sleeps, want) {
			t.Errorf("Delay muốn %v, nhận %v", want, f.sleeps)
		}
	})
	t.Run("thành công thì dừng", func(t *testing.T) {
		f := &fake{now: time.Now()}
		calls := 0
		err := Do(context.Background(), f.config(5), func(context.Context) error {
			calls++
			if calls < 3 {
				return &Retryable{Err: errBusy}
			}
			return nil
		})
		if err != nil || calls != 3 || len(f.sleeps) != 2 {
			t.Errorf("Muốn thành công ở lần 3 sau 2 lần ngủ, nhận %d lần, %d lần ngủ, %v", calls, len(f.sleeps), err)
		}
	})
	t.Run("lỗi vĩnh viễn không được thử lại", func(t *testing.T) {
		f := &fake{now: time.Now()}
		calls := 0
		bad := errors.New("400 dữ liệu sai")
		err := Do(context.Background(), f.config(5), func(context.Context) error { calls++; return bad })
		if calls != 1 || err != bad {
			t.Errorf("Muốn gọi 1 lần và trả đúng lỗi, nhận %d lần, %v", calls, err)
		}
	})
	t.Run("Retry-After lớn hơn backoff thì được tôn trọng", func(t *testing.T) {
		f := &fake{now: time.Now()}
		calls := 0
		_ = Do(context.Background(), f.config(3), failing(&calls, 7*time.Second))
		if want := seconds(7, 7); !slices.Equal(f.sleeps, want) {
			t.Errorf("Server bảo chờ 7s: muốn %v, nhận %v", want, f.sleeps)
		}
	})
	t.Run("không ngủ quá deadline", func(t *testing.T) {
		f := &fake{now: time.Now().Add(time.Hour)}
		ctx, cancel := context.WithDeadline(context.Background(), f.now.Add(2*time.Second))
		defer cancel()
		calls := 0
		err := Do(ctx, f.config(5), failing(&calls, 0))
		if calls != 3 || !errors.Is(err, errBusy) {
			t.Errorf("Còn 2s: delay 0.5 và 1 vừa, delay 2 thì không. Muốn 3 lần gọi, nhận %d (%v). So bằng cfg.Now()", calls, err)
		}
	})
	t.Run("context bị hủy lúc đang ngủ thì dừng", func(t *testing.T) {
		f := &fake{now: time.Now()}
		cfg := f.config(5)
		cfg.Sleep = func(context.Context, time.Duration) error { return context.Canceled }
		calls := 0
		err := Do(context.Background(), cfg, failing(&calls, 0))
		if calls != 1 || !errors.Is(err, context.Canceled) {
			t.Errorf("Muốn dừng sau 1 lần với context.Canceled, nhận %d lần, %v", calls, err)
		}
	})
	t.Run("budget giữ tải gần một lần khi mọi thứ đều lỗi", func(t *testing.T) {
		f := &fake{now: time.Now()}
		cfg := f.config(3)
		cfg.Budget = NewBudget(2)
		calls := 0
		for range 100 {
			_ = Do(context.Background(), cfg, failing(&calls, 0))
		}
		if calls < 110 || calls > 112 {
			t.Errorf("100 request với budget 2 token và nạp 10%%: muốn khoảng 111 lời gọi, nhận %d", calls)
		}
	})
	t.Run("budget không tích quá trần", func(t *testing.T) {
		f := &fake{now: time.Now()}
		cfg := f.config(1)
		cfg.Budget = NewBudget(2)
		calls := 0
		for range 500 {
			_ = Do(context.Background(), cfg, failing(&calls, 0))
		}
		got := 0
		for cfg.Budget.Take() {
			if got++; got > 100 {
				break
			}
		}
		if got != 2 {
			t.Errorf("Sau 500 request không retry, muốn budget đầy đúng 2 token, lấy được %d", got)
		}
	})
}
