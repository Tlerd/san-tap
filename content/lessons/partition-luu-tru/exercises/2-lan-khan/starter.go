package exercise

import (
	"sync"
	"time"
)

type Msg struct {
	ID        string
	ExpiresAt time.Time // zero: không có hạn
}

type Report struct {
	Sent, Expired, Failed []string
}

// Dispatch gửi tin từ hai làn cho tới khi cả hai channel đóng.
func Dispatch(urgent, bulk <-chan Msg, urgentWorkers, bulkWorkers int, now func() time.Time, send func(Msg) error) Report {
	var r Report
	var mu sync.Mutex
	var wg sync.WaitGroup
	handle := func(m Msg) {
		err := send(m)
		mu.Lock()
		defer mu.Unlock()
		if err != nil {
			r.Failed = append(r.Failed, m.ID)
		} else {
			r.Sent = append(r.Sent, m.ID)
		}
	}
	for i := 0; i < urgentWorkers+bulkWorkers; i++ {
		wg.Add(1)
		go func(urgent, bulk <-chan Msg) {
			defer wg.Done()
			for urgent != nil || bulk != nil {
				select {
				case m, ok := <-urgent:
					if !ok {
						urgent = nil
						continue
					}
					handle(m)
				case m, ok := <-bulk:
					if !ok {
						bulk = nil
						continue
					}
					handle(m)
				}
			}
		}(urgent, bulk)
	}
	wg.Wait()
	return r
}
