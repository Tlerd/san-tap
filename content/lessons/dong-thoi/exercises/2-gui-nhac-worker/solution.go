package exercise

import (
	"context"
	"errors"
	"sync"
)

// SendAll gửi nhắc cho mọi số, tối đa workers lần gửi cùng lúc.
func SendAll(ctx context.Context, phones []string, workers int, send func(ctx context.Context, phone string) error) (int, error) {
	var (
		wg   sync.WaitGroup
		mu   sync.Mutex
		sent int
		errs []error
	)
	jobs := make(chan string)
	for range workers {
		wg.Go(func() {
			for p := range jobs {
				if ctx.Err() != nil {
					continue
				}
				err := send(ctx, p)
				mu.Lock()
				if err != nil {
					errs = append(errs, err)
				} else {
					sent++
				}
				mu.Unlock()
			}
		})
	}
feed:
	for _, p := range phones {
		select {
		case jobs <- p:
		case <-ctx.Done():
			break feed
		}
	}
	close(jobs)
	wg.Wait()
	if err := ctx.Err(); err != nil {
		errs = append(errs, err)
	}
	return sent, errors.Join(errs...)
}
