package exercise

import (
	"context"
	"errors"
	"time"
)

var ErrNoBudget = errors.New("không đủ thời gian cho chặng kế tiếp")

type Step struct {
	Name string
	Cap  time.Duration
	Min  time.Duration
	Call func(ctx context.Context) error
}

// Run bản đầu: mỗi chặng tự lo một đồng hồ mới.
func Run(ctx context.Context, def time.Duration, steps []Step) error {
	for _, s := range steps {
		sctx, cancel := context.WithTimeout(context.Background(), def)
		err := s.Call(sctx)
		cancel()
		if err != nil {
			return err
		}
	}
	return nil
}
