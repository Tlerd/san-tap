package exercise

import (
	"errors"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"
)

var t0 = time.Date(2026, 1, 1, 20, 0, 0, 0, time.UTC)

func fill(msgs ...Msg) chan Msg {
	ch := make(chan Msg, len(msgs))
	for _, m := range msgs {
		ch <- m
	}
	close(ch)
	return ch
}

func run(t *testing.T, f func() Report) Report {
	t.Helper()
	done := make(chan Report, 1)
	go func() { done <- f() }()
	select {
	case r := <-done:
		slices.Sort(r.Sent)
		return r
	case <-time.After(time.Second):
		t.Fatal("Dispatch không trả về sau khi hai channel đã đóng")
		return Report{}
	}
}

func TestDispatch(t *testing.T) {
	now := func() time.Time { return t0 }

	t.Run("gửi đủ hai làn và ghi lỗi", func(t *testing.T) {
		r := run(t, func() Report {
			return Dispatch(fill(Msg{ID: "u1"}), fill(Msg{ID: "b1"}, Msg{ID: "b2"}), 1, 1, now, func(m Msg) error {
				if m.ID == "b2" {
					return errors.New("429")
				}
				return nil
			})
		})
		if !slices.Equal(r.Sent, []string{"b1", "u1"}) || !slices.Equal(r.Failed, []string{"b2"}) {
			t.Errorf("Muốn Sent [b1 u1] và Failed [b2], nhận Sent %v, Failed %v", r.Sent, r.Failed)
		}
	})

	t.Run("OTP hết hạn thì không gửi", func(t *testing.T) {
		var mu sync.Mutex
		var called []string
		r := run(t, func() Report {
			urgent := fill(Msg{ID: "old", ExpiresAt: t0.Add(-time.Second)}, Msg{ID: "edge", ExpiresAt: t0}, Msg{ID: "ok", ExpiresAt: t0.Add(time.Minute)})
			return Dispatch(urgent, fill(), 1, 1, now, func(m Msg) error {
				mu.Lock()
				defer mu.Unlock()
				called = append(called, m.ID)
				return nil
			})
		})
		if !slices.Equal(called, []string{"ok"}) || len(r.Expired) != 2 {
			t.Errorf("Chỉ 'ok' được gửi, 2 tin vào Expired. Đã gọi send cho %v, Expired %v", called, r.Expired)
		}
	})

	t.Run("hạn được xét ngay trước khi gửi", func(t *testing.T) {
		var mu sync.Mutex
		clock := t0
		read := func() time.Time { mu.Lock(); defer mu.Unlock(); return clock }
		r := run(t, func() Report {
			urgent := fill(Msg{ID: "a", ExpiresAt: t0.Add(5 * time.Minute)}, Msg{ID: "b", ExpiresAt: t0.Add(5 * time.Minute)})
			return Dispatch(urgent, fill(), 1, 1, read, func(m Msg) error {
				mu.Lock()
				defer mu.Unlock()
				clock = clock.Add(10 * time.Minute)
				return nil
			})
		})
		if len(r.Sent) != 1 || len(r.Expired) != 1 {
			t.Errorf("Tin thứ hai hết hạn trong lúc chờ tin thứ nhất: muốn 1 Sent, 1 Expired. Nhận %v và %v", r.Sent, r.Expired)
		}
	})

	t.Run("làn hàng loạt treo, OTP vẫn đi", func(t *testing.T) {
		gate := make(chan struct{})
		sentUrgent := make(chan struct{}, 1)
		urgent := make(chan Msg, 1)
		var mu sync.Mutex
		busy, peak := 0, 0
		var bulk []Msg
		for range 10 {
			bulk = append(bulk, Msg{ID: "b"})
		}
		done := make(chan struct{})
		go func() {
			defer close(done)
			Dispatch(urgent, fill(bulk...), 1, 2, now, func(m Msg) error {
				if !strings.HasPrefix(m.ID, "b") {
					sentUrgent <- struct{}{}
					return nil
				}
				mu.Lock()
				busy++
				peak = max(peak, busy)
				mu.Unlock()
				<-gate
				mu.Lock()
				busy--
				mu.Unlock()
				return nil
			})
		}()
		time.Sleep(100 * time.Millisecond)
		urgent <- Msg{ID: "otp", ExpiresAt: t0.Add(time.Minute)}
		close(urgent)
		select {
		case <-sentUrgent:
		case <-time.After(500 * time.Millisecond):
			t.Error("OTP bị kẹt sau tin hàng loạt. Worker của làn khẩn không được đọc làn hàng loạt.")
		}
		mu.Lock()
		if peak > 2 {
			t.Errorf("Làn hàng loạt có 2 worker nhưng %d lời gọi chạy cùng lúc", peak)
		}
		mu.Unlock()
		close(gate)
		select {
		case <-done:
		case <-time.After(time.Second):
			t.Error("Dispatch không trả về sau khi mở lại làn hàng loạt")
		}
	})
}
