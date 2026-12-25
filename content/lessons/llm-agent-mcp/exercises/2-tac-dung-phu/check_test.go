package exercise

import (
	"errors"
	"sync"
	"testing"
	"time"
)

type gate struct {
	mu   sync.Mutex
	keys []string
	err  error
}

func (g *gate) refund(key string, _ int) error {
	time.Sleep(time.Millisecond)
	g.mu.Lock()
	defer g.mu.Unlock()
	g.keys = append(g.keys, key)
	return g.err
}

func make2() (*Refunder, *gate) {
	g := &gate{}
	return &Refunder{Orders: map[int]Order{12: {7, 200000}, 13: {7, 50000}}, AutoLimit: 100000, Gateway: g.refund}, g
}

func TestRefund(t *testing.T) {
	t.Run("đơn nhỏ chạy với khóa theo đơn", func(t *testing.T) {
		r, g := make2()
		if err := r.Refund(7, 13, 0); err != nil || len(g.keys) != 1 || g.keys[0] != "refund:13" {
			t.Errorf("Nhận %v, khóa %v", err, g.keys)
		}
	})
	t.Run("không đụng đơn của người khác", func(t *testing.T) {
		r, g := make2()
		if a, b := r.Refund(8, 13, 0), r.Refund(7, 99, 0); !errors.Is(a, ErrNotFound) || !errors.Is(b, ErrNotFound) || len(g.keys) != 0 {
			t.Errorf("Muốn ErrNotFound và không gọi cổng, nhận %v, %v, %v", a, b, g.keys)
		}
	})
	t.Run("đơn lớn cần duyệt đúng số tiền", func(t *testing.T) {
		r, g := make2()
		for _, approved := range []int{0, 150000, 999999} {
			if err := r.Refund(7, 12, approved); !errors.Is(err, ErrNeedApproval) {
				t.Errorf("approved=%d: muốn ErrNeedApproval, nhận %v", approved, err)
			}
		}
		if len(g.keys) != 0 {
			t.Fatalf("Chưa duyệt đúng mà đã gọi cổng: %v", g.keys)
		}
		if err := r.Refund(7, 12, 200000); err != nil || len(g.keys) != 1 {
			t.Errorf("Đã duyệt đúng số tiền: nhận %v, %v", err, g.keys)
		}
	})
	t.Run("gọi song song chỉ tới cổng một lần", func(t *testing.T) {
		r, g := make2()
		var wg sync.WaitGroup
		for range 20 {
			wg.Go(func() { _ = r.Refund(7, 13, 0) })
		}
		wg.Wait()
		if len(g.keys) != 1 {
			t.Errorf("20 lời gọi cùng lúc làm cổng chạy %d lần. Kiểm và ghi phải nằm trong cùng một lần giữ khóa", len(g.keys))
		}
	})
	t.Run("cổng lỗi thì lần sau thử lại được", func(t *testing.T) {
		r, g := make2()
		g.err = errors.New("timeout")
		if err := r.Refund(7, 13, 0); err == nil {
			t.Fatal("Cổng lỗi mà công cụ báo thành công")
		}
		g.err = nil
		if err := r.Refund(7, 13, 0); err != nil || len(g.keys) != 2 || g.keys[0] != g.keys[1] {
			t.Errorf("Lần sau phải gọi lại cổng với cùng khóa, nhận %v, %v", err, g.keys)
		}
	})
}
