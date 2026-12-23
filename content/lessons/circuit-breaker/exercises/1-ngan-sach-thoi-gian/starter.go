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
	// Bản này cho mỗi bước trọn giới hạn riêng, không nhìn đồng hồ chung.
	for _, s := range steps {
		if err := s.Call(s.Cap); err != nil {
			return err
		}
	}
	return nil
}
