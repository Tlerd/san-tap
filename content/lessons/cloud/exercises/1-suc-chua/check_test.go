package exercise

import "testing"

var svc = Service{Concurrency: 60, Min: 0, Max: 4, Pool: 6}

func eq(t *testing.T, got, want Result) {
	t.Helper()
	if got != want {
		t.Errorf("muốn %+v, nhận %+v", want, got)
	}
}

func TestPlan(t *testing.T) {
	t.Run("làm tròn lên", func(t *testing.T) {
		eq(t, Plan(svc, 7, 100, 0), Result{InFlight: 1, Instances: 1, DBConns: 6})
		eq(t, Plan(svc, 305, 200, 0), Result{InFlight: 61, Instances: 2, DBConns: 12})
	})
	t.Run("kết nối mở lâu cũng chiếm chỗ", func(t *testing.T) {
		eq(t, Plan(svc, 100, 200, 100), Result{InFlight: 120, Instances: 2, DBConns: 12})
		eq(t, Plan(svc, 0, 200, 61), Result{InFlight: 61, Instances: 2, DBConns: 12})
	})
	t.Run("chạm trần thì request phải chờ", func(t *testing.T) {
		eq(t, Plan(svc, 1000, 300, 0), Result{InFlight: 300, Instances: 4, Waiting: 60, DBConns: 24})
	})
	t.Run("giữ sẵn min instance khi vắng", func(t *testing.T) {
		warm := svc
		warm.Min = 1
		eq(t, Plan(warm, 0, 200, 0), Result{Instances: 1, DBConns: 6})
		eq(t, Plan(svc, 0, 200, 0), Result{})
	})
	t.Run("trần an toàn tính cả lúc deploy", func(t *testing.T) {
		for _, c := range []struct{ db, res, pool, rev, want int }{
			{100, 10, 6, 1, 15}, {100, 10, 6, 2, 7}, {25, 5, 6, 2, 1}, {10, 20, 6, 1, 0},
		} {
			if got := SafeMax(c.db, c.res, c.pool, c.rev); got != c.want {
				t.Errorf("SafeMax(%d, %d, %d, %d): muốn %d, nhận %d. Nhớ trừ phần chừa lại và tính mọi revision cùng chạy.", c.db, c.res, c.pool, c.rev, c.want, got)
			}
		}
	})
}
