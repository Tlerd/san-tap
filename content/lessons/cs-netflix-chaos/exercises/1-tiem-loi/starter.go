package exercise

import (
	"errors"
	"math/rand/v2"
)

var ErrInjected = errors.New("chaos: lỗi cố ý")

type Config struct {
	Rate    float64
	Seed    uint64
	Enabled func() bool
	InGroup func(userID int) bool
}

type Injector struct {
	cfg  Config
	next func(userID int) error
}

func New(cfg Config, next func(userID int) error) *Injector {
	return &Injector{cfg: cfg, next: next}
}

// Call hiện gây lỗi cho mọi người, không theo seed.
func (i *Injector) Call(userID int) error {
	err := i.next(userID)
	if rand.Float64() < i.cfg.Rate {
		return ErrInjected
	}
	return err
}

func (i *Injector) Injected() int {
	return 0
}
