package exercise

import (
	"context"
	"fmt"
	"testing"
)

func fake(err error, calls *int) Provider {
	return func(string, string) error {
		*calls++
		return err
	}
}

func TestSend(t *testing.T) {
	temp := fmt.Errorf("429: %w", ErrTemporary)
	perm := fmt.Errorf("550: %w", ErrPermanent)
	cases := []struct {
		name          string
		first, second error
		want          string
		secondCalls   int
	}{
		{"nhà đầu gửi được", nil, nil, "sent", 0},
		{"lỗi tạm thì sang nhà hai", temp, nil, "sent", 1},
		{"cả hai lỗi tạm", temp, temp, "retry", 1},
		{"địa chỉ hỏng thì không thử nhà hai", perm, nil, "suppressed", 0},
		{"hết giờ là chưa rõ, không gửi lần nữa", context.DeadlineExceeded, nil, "unknown", 0},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			var a, b int
			s := &Sender{Providers: []Provider{fake(c.first, &a), fake(c.second, &b)}}
			got := s.Send("x", "chào")
			if got != c.want || a != 1 || b != c.secondCalls {
				t.Errorf("Muốn %q, nhà một gọi 1, nhà hai gọi %d. Nhận %q, %d, %d", c.want, c.secondCalls, got, a, b)
			}
		})
	}

	t.Run("địa chỉ đã chặn thì lần sau không gọi", func(t *testing.T) {
		var n int
		s := &Sender{Providers: []Provider{fake(perm, &n)}}
		s.Send("x", "1")
		if got := s.Send("x", "2"); got != "suppressed" || n != 1 {
			t.Errorf("Muốn suppressed và chỉ 1 lần gọi, nhận %q sau %d lần gọi", got, n)
		}
	})

	t.Run("chưa rõ thì không chặn", func(t *testing.T) {
		var n int
		s := &Sender{Providers: []Provider{fake(context.DeadlineExceeded, &n)}}
		s.Send("x", "1")
		if s.Send("x", "2"); n != 2 {
			t.Errorf("Địa chỉ bị chặn sai sau lỗi chưa rõ: nhà cung cấp được gọi %d lần", n)
		}
	})
}
