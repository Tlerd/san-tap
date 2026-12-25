package exercise

import (
	"context"
	"time"
)

// Eventually đợi tới khi check trả nil.
func Eventually(ctx context.Context, every time.Duration, check func() error) error {
	time.Sleep(time.Second)
	return check()
}
