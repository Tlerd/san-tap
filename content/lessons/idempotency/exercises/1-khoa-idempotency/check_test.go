package exercise

import (
	"errors"
	"fmt"
	"testing"
	"time"
)

type gateway struct {
	calls int
	err   error
	now   time.Time
}

func setup() (*Service, *gateway) {
	g := &gateway{now: time.Unix(1_800_000_000, 0)}
	s := NewService(func(string, int) error { g.calls++; return g.err }, func() time.Time { return g.now }, 24*time.Hour)
	return s, g
}

var req = Request{BookingID: 42, Amount: 200_000}

func expect(t *testing.T, g *gateway, got Reply, status, calls int) {
	t.Helper()
	if got.Status != status || g.calls != calls {
		t.Errorf("Muốn status %d và %d lần gọi cổng, nhận %d và %d lần", status, calls, got.Status, g.calls)
	}
}

func TestPay(t *testing.T) {
	t.Run("thiếu khóa thì không trừ tiền", func(t *testing.T) {
		s, g := setup()
		expect(t, g, s.Pay(7, "", req), 400, 0)
	})
	t.Run("gửi lại nhận đúng câu trả lời cũ", func(t *testing.T) {
		s, g := setup()
		first := s.Pay(7, "k1", req)
		again := s.Pay(7, "k1", req)
		expect(t, g, again, 201, 1)
		if again != first {
			t.Errorf("Muốn đúng reply đã lưu %+v, nhận %+v", first, again)
		}
	})
	t.Run("bị từ chối cũng được lưu lại", func(t *testing.T) {
		s, g := setup()
		g.err = fmt.Errorf("cổng: %w", ErrDeclined)
		s.Pay(7, "k1", req)
		g.err = nil
		expect(t, g, s.Pay(7, "k1", req), 402, 1)
	})
	t.Run("cùng khóa khác nội dung là 422", func(t *testing.T) {
		s, g := setup()
		s.Pay(7, "k1", req)
		expect(t, g, s.Pay(7, "k1", Request{42, 300_000}), 422, 1)
	})
	t.Run("khóa của khách này không dính khách khác", func(t *testing.T) {
		s, g := setup()
		s.Pay(7, "k1", req)
		expect(t, g, s.Pay(8, "k1", req), 201, 2)
	})
	t.Run("không biết kết quả thì không trừ lại", func(t *testing.T) {
		s, g := setup()
		g.err = errors.New("timeout")
		expect(t, g, s.Pay(7, "k1", req), 202, 1)
		g.err = nil
		expect(t, g, s.Pay(7, "k1", req), 409, 1)
		g.now = g.now.Add(100 * time.Hour)
		expect(t, g, s.Pay(7, "k1", req), 409, 1)
	})
	t.Run("khóa đã xong hết hạn đúng sau ttl", func(t *testing.T) {
		s, g := setup()
		s.Pay(7, "k1", req)
		g.now = g.now.Add(24*time.Hour - time.Second)
		expect(t, g, s.Pay(7, "k1", req), 201, 1)
		g.now = g.now.Add(time.Second)
		expect(t, g, s.Pay(7, "k1", req), 201, 2)
	})
	t.Run("request thứ hai tới khi request đầu chưa xong", func(t *testing.T) {
		var s *Service
		calls := 0
		var second Reply
		s = NewService(func(string, int) error {
			calls++
			if calls == 1 {
				second = s.Pay(7, "k1", req) // bấm đúp trong lúc cổng đang xử lý
			}
			return nil
		}, time.Now, time.Hour)
		done := make(chan Reply, 1)
		go func() { done <- s.Pay(7, "k1", req) }()
		select {
		case first := <-done:
			if first.Status != 201 || second.Status != 409 || calls != 1 {
				t.Errorf("Muốn 201 và 409 với 1 lần trừ, nhận %d, %d, %d lần", first.Status, second.Status, calls)
			}
		case <-time.After(time.Second):
			t.Error("Bị kẹt: đừng giữ mutex trong lúc gọi charge")
		}
	})
}
