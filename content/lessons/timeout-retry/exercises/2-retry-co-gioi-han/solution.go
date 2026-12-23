package exercise

import (
	"context"
	"errors"
	"sync"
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

type Budget struct {
	mu           sync.Mutex
	units, limit int // đơn vị: một phần mười token
}

func NewBudget(max int) *Budget { return &Budget{units: max * 10, limit: max * 10} }

func (b *Budget) deposit() {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.units = min(b.units+1, b.limit)
}

func (b *Budget) Take() bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.units < 10 {
		return false
	}
	b.units -= 10
	return true
}

func Do(ctx context.Context, cfg Config, op func(context.Context) error) error {
	if cfg.Budget != nil {
		cfg.Budget.deposit()
	}
	ceiling := cfg.Base
	for attempt := 1; ; attempt++ {
		err := op(ctx)
		var r *Retryable
		if err == nil || !errors.As(err, &r) || attempt >= cfg.MaxAttempts {
			return err
		}
		delay := time.Duration(cfg.Rand() * float64(min(ceiling, cfg.Cap)))
		ceiling = min(ceiling*2, cfg.Cap)
		delay = max(delay, r.After)
		if deadline, ok := ctx.Deadline(); ok && !cfg.Now().Add(delay).Before(deadline) {
			return err
		}
		if cfg.Budget != nil && !cfg.Budget.Take() {
			return err
		}
		if serr := cfg.Sleep(ctx, delay); serr != nil {
			return serr
		}
	}
}
