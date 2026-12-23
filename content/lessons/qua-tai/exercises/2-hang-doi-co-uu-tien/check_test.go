package exercise

import (
	"errors"
	"testing"
	"time"
)

var t0 = time.Date(2026, 1, 4, 20, 0, 0, 0, time.UTC)

func job(id string, prio, ttlSec int) Job {
	return Job{ID: id, Prio: prio, Deadline: t0.Add(time.Duration(ttlSec) * time.Second)}
}

func ids(jobs []Job) string {
	s := ""
	for _, j := range jobs {
		s += j.ID + " "
	}
	return s
}

func drain(q *Queue, now time.Time) string {
	s := ""
	for range 20 {
		j, _, ok := q.Pop(now)
		if !ok {
			break
		}
		s += j.ID + " "
	}
	return s
}

func TestQueue(t *testing.T) {
	t.Run("đầy và cùng ưu tiên thì từ chối việc mới", func(t *testing.T) {
		q := NewQueue(2)
		q.Push(job("a", 1, 10), t0)
		q.Push(job("b", 1, 10), t0)
		if _, err := q.Push(job("c", 1, 10), t0); !errors.Is(err, ErrFull) {
			t.Fatalf("Hàng 2 chỗ đã đầy, muốn ErrFull, nhận %v. Hàng đợi phải có chặn", err)
		}
		if got := drain(q, t0); got != "a b " {
			t.Fatalf("Hàng phải còn a b theo thứ tự vào, nhận %q", got)
		}
	})
	t.Run("việc quan trọng đẩy việc ít quan trọng vào sau cùng", func(t *testing.T) {
		q := NewQueue(3)
		q.Push(job("goiy1", 1, 10), t0)
		q.Push(job("lich", 2, 10), t0)
		q.Push(job("goiy2", 1, 10), t0)
		dropped, err := q.Push(job("thanhtoan", 3, 10), t0)
		if err != nil || ids(dropped) != "goiy2 " {
			t.Fatalf("Muốn nhận thanh toán và báo đã bỏ goiy2, nhận dropped %q, lỗi %v", ids(dropped), err)
		}
		if got := drain(q, t0); got != "thanhtoan lich goiy1 " {
			t.Fatalf("Thứ tự lấy ra theo ưu tiên phải là thanhtoan lich goiy1, nhận %q", got)
		}
	})
	t.Run("không làm việc đã hết hạn và báo lại nó", func(t *testing.T) {
		q := NewQueue(5)
		q.Push(job("cu", 3, 2), t0)
		q.Push(job("moi", 1, 30), t0)
		j, dropped, ok := q.Pop(t0.Add(2 * time.Second))
		if !ok || j.ID != "moi" || ids(dropped) != "cu " {
			t.Fatalf("Đúng hạn của cu thì nó đã hết hạn: muốn lấy moi và bỏ cu, nhận %q, bỏ %q", j.ID, ids(dropped))
		}
	})
	t.Run("việc hết hạn không chiếm chỗ", func(t *testing.T) {
		q := NewQueue(2)
		q.Push(job("a", 5, 1), t0)
		q.Push(job("b", 5, 30), t0)
		dropped, err := q.Push(job("c", 1, 30), t0.Add(5*time.Second))
		if err != nil || ids(dropped) != "a " {
			t.Fatalf("a đã hết hạn nên còn chỗ cho c: muốn bỏ a và nhận c, nhận bỏ %q, lỗi %v", ids(dropped), err)
		}
	})
	t.Run("hàng rỗng", func(t *testing.T) {
		q := NewQueue(1)
		q.Push(job("a", 1, 1), t0)
		_, dropped, ok := q.Pop(t0.Add(time.Minute))
		if ok || ids(dropped) != "a " {
			t.Fatalf("Chỉ có việc hết hạn: muốn ok = false và bỏ a, nhận ok = %v, bỏ %q", ok, ids(dropped))
		}
	})
}
