package exercise

import (
	"errors"
	"time"
)

var (
	ErrOpen     = errors.New("circuit breaker đang mở")
	ErrRejected = errors.New("bên kia từ chối yêu cầu")
)

type Config struct {
	Window    int
	MinCalls  int
	Threshold float64 // 0.5 là 50%
	OpenFor   time.Duration
	Trials    int
	Now       func() time.Time
}

type Breaker struct {
	cfg Config
}

func New(cfg Config) *Breaker { return &Breaker{cfg: cfg} }

func (b *Breaker) Do(fn func() error) error {
	// TODO: closed, open, half-open.
	return fn()
}
