package exercise

import "time"

type Report struct {
	Sent, Dropped, Failed int
	Latencies             []time.Duration
}

// Run phát tải theo mô hình mở.
func Run(rate int, total time.Duration, maxInFlight int, do func() error) Report {
	var r Report
	n := int(total.Seconds() * float64(rate))
	for range n {
		start := time.Now()
		if do() != nil {
			r.Failed++
		}
		r.Sent++
		r.Latencies = append(r.Latencies, time.Since(start))
	}
	return r
}
