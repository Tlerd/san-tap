package exercise

import (
	"math"
	"time"
)

type Load struct {
	PeakRPS          float64
	ReadShare        float64 // 0..1
	Latency          time.Duration
	PerInstance      int     // request cùng lúc một instance giữ được
	TargetUtil       float64 // 0..1
	Zones            int
	QueriesPerRead   int
	QueriesPerWrite  int
	CacheHit         float64 // 0..1, chỉ cho đọc
	PoolPerInstance  int
}

type Plan struct {
	Concurrency    int
	Instances      int
	DBQPS          int
	DBQPSCacheDown int
	Connections    int
}

// ceil làm tròn lên, bỏ qua sai số rất nhỏ của số thực. Đã viết sẵn.
func ceil(x float64) int { return int(math.Ceil(x - 1e-9)) }

func Estimate(l Load) Plan {
	concurrency := ceil(l.PeakRPS * l.Latency.Seconds())
	instances := ceil(float64(concurrency) / (float64(l.PerInstance) * l.TargetUtil))
	if l.Zones > 1 {
		instances = ceil(float64(instances)/float64(l.Zones-1)) * l.Zones
	}
	reads := l.PeakRPS * l.ReadShare
	writes := l.PeakRPS - reads
	qps := func(hit float64) int {
		return ceil(reads*(1-hit)*float64(l.QueriesPerRead) + writes*float64(l.QueriesPerWrite))
	}
	return Plan{
		Concurrency:    concurrency,
		Instances:      instances,
		DBQPS:          qps(l.CacheHit),
		DBQPSCacheDown: qps(0),
		Connections:    instances * l.PoolPerInstance,
	}
}
