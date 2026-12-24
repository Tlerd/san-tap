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
	add := func(list *[]string, id string) {
		mu.Lock()
		defer mu.Unlock()
		*list = append(*list, id)
	}
	lane := func(ch <-chan Msg, workers int) {
		for i := 0; i < workers; i++ {
			wg.Add(1)
			go func() {
				defer wg.Done()
				for m := range ch {
					switch {
					case !m.ExpiresAt.IsZero() && !now().Before(m.ExpiresAt):
						add(&r.Expired, m.ID)
					case send(m) != nil:
						add(&r.Failed, m.ID)
					default:
						add(&r.Sent, m.ID)
					}
				}
			}()
		}
	}
	lane(urgent, urgentWorkers)
	lane(bulk, bulkWorkers)
	wg.Wait()
	return r
}
