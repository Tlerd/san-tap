package exercise

import (
	"errors"
	"time"
)

var ErrNoBudget = errors.New("không còn đủ thời gian")

type Step struct {
	Name     string
	Cap      time.Duration // giới hạn riêng của bước
	P99      time.Duration // thời gian bước này thường cần
	Optional bool
	Call     func(timeout time.Duration) error
}

func Run(now func() time.Time, deadline time.Time, steps []Step) error {
	for i, s := range steps {
		var reserve time.Duration
		for _, later := range steps[i+1:] {
			if !later.Optional {
				reserve += later.P99
			}
		}
		timeout := min(s.Cap, deadline.Sub(now())-reserve)
		if timeout < s.P99 {
			if s.Optional {
				continue
			}
			return ErrNoBudget
		}
		if err := s.Call(timeout); err != nil && !s.Optional {
			return err
		}
	}
	return nil
}
