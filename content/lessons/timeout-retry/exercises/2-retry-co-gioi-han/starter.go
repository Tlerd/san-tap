package exercise

import (
	"context"
	"time"
)

// Retryable đánh dấu lỗi được phép thử lại. After là Retry-After của server.
type Retryable struct {
	After time.Duration
	Err   error
}

func (e *Retryable) Error() string { return "retryable: " + e.Err.Error() }
func (e *Retryable) Unwrap() error { return e.Err }

type Config struct {
	MaxAttempts int
	Base, Cap   time.Duration
	Now         func() time.Time
	Sleep       func(context.Context, time.Duration) error
	Rand        func() float64 // trong [0, 1)
	Budget      *Budget        // nil là không giới hạn
}

type Budget struct{}

func NewBudget(max int) *Budget { return &Budget{} }

func (b *Budget) Take() bool { return true }

// Do đang thử lại mọi lỗi, ngay lập tức.
func Do(ctx context.Context, cfg Config, op func(context.Context) error) error {
	var err error
	for range cfg.MaxAttempts {
		if err = op(ctx); err == nil {
			return nil
		}
	}
	return err
}
