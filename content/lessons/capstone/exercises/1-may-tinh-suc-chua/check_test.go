package exercise

import (
	"testing"
	"time"
)

func base() Load {
	return Load{
		PeakRPS: 2000, ReadShare: 0.975, Latency: 100 * time.Millisecond,
		PerInstance: 50, TargetUtil: 0.6, Zones: 3,
		QueriesPerRead: 2, QueriesPerWrite: 4, CacheHit: 0.9, PoolPerInstance: 10,
	}
}

func eq(t *testing.T, what string, got, want int, hint string) {
	t.Helper()
	if got != want {
		t.Errorf("%s: muốn %d, nhận %d. %s", what, want, got, hint)
	}
}

func TestEstimate(t *testing.T) {
	t.Run("số request cùng lúc theo Little", func(t *testing.T) {
		eq(t, "Concurrency", Estimate(base()).Concurrency, 200, "2000 req/s × 0,1 s")
	})
	t.Run("instance chừa dư và chịu mất một zone", func(t *testing.T) {
		eq(t, "Instances", Estimate(base()).Instances, 12, "Cần 7 ở mức 60%, hai zone còn lại gánh đủ 7 nên mỗi zone 4")
	})
	t.Run("một zone thì không nhân thêm", func(t *testing.T) {
		l := base()
		l.Zones = 1
		eq(t, "Instances", Estimate(l).Instances, 7, "Chỉ tính mức sử dụng 60%")
	})
	t.Run("cache chỉ giảm phần đọc", func(t *testing.T) {
		p := Estimate(base())
		eq(t, "DBQPS", p.DBQPS, 590, "1950×10%×2 cộng 50×4")
		eq(t, "DBQPSCacheDown", p.DBQPSCacheDown, 4100, "1950×2 cộng 50×4")
	})
	t.Run("cache trúng hết thì vẫn còn lệnh ghi", func(t *testing.T) {
		l := base()
		l.CacheHit = 1
		eq(t, "DBQPS", Estimate(l).DBQPS, 200, "Ghi không đi qua cache")
	})
	t.Run("kết nối là pool nhân số instance", func(t *testing.T) {
		eq(t, "Connections", Estimate(base()).Connections, 120, "12 instance × pool 10")
	})
	t.Run("tải khác cũng đúng và luôn làm tròn lên", func(t *testing.T) {
		l := base()
		l.PeakRPS, l.Latency, l.Zones = 1000, 45*time.Millisecond, 2
		p := Estimate(l)
		eq(t, "Concurrency", p.Concurrency, 45, "1000 × 0,045")
		eq(t, "Instances", p.Instances, 4, "Cần 2, hai zone nên mỗi zone phải đủ cả 2")
	})
}
