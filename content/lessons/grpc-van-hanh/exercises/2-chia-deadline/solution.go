package exercise

import (
	"context"
	"errors"
	"fmt"
	"time"
)

var ErrNoBudget = errors.New("không đủ thời gian cho chặng kế tiếp")

type Step struct {
	Name string
	Cap  time.Duration
	Min  time.Duration
	Call func(ctx context.Context) error
}

func Run(ctx context.Context, def time.Duration, steps []Step) error {
	if _, ok := ctx.Deadline(); !ok {
		var cancel context.CancelFunc
		ctx, cancel = context.WithTimeout(ctx, def)
		defer cancel()
	}
	deadline, _ := ctx.Deadline()
	for _, s := range steps {
		if err := ctx.Err(); err != nil {
			return err
		}
		if time.Until(deadline) < s.Min {
			return fmt.Errorf("%s: %w", s.Name, ErrNoBudget)
		}
		if err := call(ctx, s); err != nil {
			return fmt.Errorf("%s: %w", s.Name, err)
		}
	}
	return nil
}

func call(ctx context.Context, s Step) error {
	var cancel context.CancelFunc
	if s.Cap > 0 {
		ctx, cancel = context.WithTimeout(ctx, s.Cap)
	} else {
		ctx, cancel = context.WithCancel(ctx)
	}
	defer cancel()
	return s.Call(ctx)
}
