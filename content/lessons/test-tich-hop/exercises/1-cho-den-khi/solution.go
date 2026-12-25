package exercise

import (
	"context"
	"fmt"
	"time"
)

// Eventually đợi tới khi check trả nil.
func Eventually(ctx context.Context, every time.Duration, check func() error) error {
	for {
		err := check()
		if err == nil {
			return nil
		}
		select {
		case <-ctx.Done():
			return fmt.Errorf("chưa đạt: %w (lần cuối: %w)", ctx.Err(), err)
		case <-time.After(every):
		}
	}
}
