package exercise

import "math"

type Workload struct {
	PerMinute     []int // số request của từng phút trong một ngày
	MeanMs        float64
	PerInstance   int
	TargetUtil    float64
	Spare         int
	RowsPerDay    int
	BytesPerRow   int
	Overhead      float64
	ResponseBytes int
}

type Estimate struct {
	PeakRPS         float64
	InFlight        float64
	Instances       int
	StorageYear     float64
	PeakBytesPerSec float64
	EgressMonth     float64
}

func Plan(w Workload) Estimate {
	peak, total := 0, 0
	for _, n := range w.PerMinute {
		total += n
		peak = max(peak, n)
	}
	rps := float64(peak) / 60
	inFlight := rps * w.MeanMs / 1000
	need := int(math.Ceil(inFlight/(float64(w.PerInstance)*w.TargetUtil) - 1e-9))
	return Estimate{
		PeakRPS:         rps,
		InFlight:        inFlight,
		Instances:       max(need, 1) + w.Spare,
		StorageYear:     float64(w.RowsPerDay) * float64(w.BytesPerRow) * w.Overhead * 365,
		PeakBytesPerSec: rps * float64(w.ResponseBytes),
		EgressMonth:     float64(total) * float64(w.ResponseBytes) * 30,
	}
}
