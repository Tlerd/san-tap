package exercise

import (
	"sync"
	"time"
)

type Report struct {
	Sent, Dropped, Failed int
	Latencies             []time.Duration
}

// Run phát tải theo mô hình mở.
func Run(rate int, total time.Duration, maxInFlight int, do func() error) Report {
	var (
		r  Report
		mu sync.Mutex
		wg sync.WaitGroup
	)
	slots := make(chan struct{}, maxInFlight)
	interval := time.Second / time.Duration(rate)
	start := time.Now()
	for i := 0; time.Duration(i)*interval < total; i++ {
		at := start.Add(time.Duration(i) * interval)
		time.Sleep(time.Until(at))
		select {
		case slots <- struct{}{}:
		default:
			r.Dropped++
			continue
		}
		r.Sent++
		wg.Go(func() {
			err := do()
			d := time.Since(at)
			<-slots
			mu.Lock()
			defer mu.Unlock()
			r.Latencies = append(r.Latencies, d)
			if err != nil {
				r.Failed++
			}
		})
	}
	wg.Wait()
	return r
}
