package exercise

import (
	"errors"
	"slices"
	"testing"
	"time"
)

var now = time.Unix(1_800_000_000, 0)

type fake struct {
	s         *Store
	status    map[int]string
	down      map[int]bool // lookup lỗi
	refundErr bool
	keys      []string
	stateAt   []State
}

func (f *fake) Lookup(id int) (string, error) {
	if f.down[id] {
		return "", ErrGateway
	}
	return f.status[id], nil
}

func (f *fake) Refund(key string, id int) error {
	f.keys = append(f.keys, key)
	f.stateAt = append(f.stateAt, f.s.Payments[id].State)
	if f.refundErr {
		return ErrGateway
	}
	return nil
}

func setup(state State, age time.Duration, status string, hold bool) (*Store, *fake) {
	s := &Store{
		Payments:  map[int]*Payment{17: {ID: 17, BookingID: 42, State: state, CreatedAt: now.Add(-age)}},
		HoldAlive: map[int]bool{42: hold},
		Confirmed: map[int]bool{},
	}
	return s, &fake{s: s, status: map[int]string{17: status}, down: map[int]bool{}}
}

func TestReconcile(t *testing.T) {
	cases := []struct {
		name      string
		state     State
		age       time.Duration
		status    string
		hold      bool
		want      State
		confirmed bool
		refunds   int
	}{
		{"đã trừ tiền và còn giữ chỗ", Unknown, time.Hour, "succeeded", true, Succeeded, true, 0},
		{"đã trừ tiền nhưng hết giữ chỗ thì hoàn", Pending, time.Hour, "succeeded", false, Refunded, false, 1},
		{"cổng báo thất bại", Pending, time.Minute, "failed", true, Failed, false, 0},
		{"cổng chưa có giao dịch và đơn còn mới", Pending, 4 * time.Minute, "none", true, Pending, false, 0},
		{"cổng chưa có giao dịch và đơn đã cũ", Pending, 5 * time.Minute, "none", true, Unknown, false, 0},
		{"không đụng thanh toán đã xong", Refunded, time.Hour, "succeeded", true, Refunded, false, 0},
		{"không đụng thanh toán đã thất bại", Failed, time.Hour, "succeeded", true, Failed, false, 0},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			s, g := setup(c.state, c.age, c.status, c.hold)
			for range 2 {
				if err := Reconcile(s, g, now); err != nil {
					t.Fatalf("Không được lỗi, nhận %v", err)
				}
			}
			if got := s.Payments[17].State; got != c.want || s.Confirmed[42] != c.confirmed || len(g.keys) != c.refunds {
				t.Errorf("Muốn %s, xác nhận=%v, %d lần hoàn (sau hai lần chạy). Nhận %s, %v, %d", c.want, c.confirmed, c.refunds, got, s.Confirmed[42], len(g.keys))
			}
		})
	}
	t.Run("ghi refunding trước, hoàn lỗi thì thử lại cùng key", func(t *testing.T) {
		s, g := setup(Pending, time.Hour, "succeeded", false)
		g.refundErr = true
		if err := Reconcile(s, g, now); !errors.Is(err, ErrGateway) || s.Payments[17].State != Refunding {
			t.Errorf("Hoàn lỗi: muốn lỗi và trạng thái refunding, nhận %v, %s", err, s.Payments[17].State)
		}
		g.refundErr = false
		g.down[17] = true
		if err := Reconcile(s, g, now); err != nil || s.Payments[17].State != Refunded {
			t.Errorf("Lần sau không cần lookup, muốn refunded, nhận %v, %s", err, s.Payments[17].State)
		}
		if !slices.Equal(g.keys, []string{"refund-17", "refund-17"}) {
			t.Errorf("Muốn hai lần cùng key refund-17, nhận %v", g.keys)
		}
		if len(g.stateAt) == 0 || g.stateAt[0] != Refunding {
			t.Errorf("Lúc gọi Refund trạng thái phải là refunding, nhận %v", g.stateAt)
		}
	})
	t.Run("một thanh toán lỗi không chặn cái sau", func(t *testing.T) {
		s, g := setup(Pending, time.Hour, "succeeded", true)
		s.Payments[18] = &Payment{ID: 18, BookingID: 43, State: Pending, CreatedAt: now}
		g.status[18] = "failed"
		g.down[17] = true
		if err := Reconcile(s, g, now); !errors.Is(err, ErrGateway) || s.Payments[18].State != Failed || s.Payments[17].State != Pending {
			t.Errorf("Muốn lỗi của 17 được trả về và 18 vẫn xử lý xong, nhận %v, 17=%s, 18=%s", err, s.Payments[17].State, s.Payments[18].State)
		}
	})
}
