package exercise

import (
	"errors"
	"math/rand/v2"
	"sync"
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
	mu   sync.Mutex
	r    *rand.Rand
	n    int
}

func New(cfg Config, next func(userID int) error) *Injector {
	return &Injector{cfg: cfg, next: next, r: rand.New(rand.NewPCG(cfg.Seed, 0))}
}

func (i *Injector) hit() bool {
	i.mu.Lock()
	defer i.mu.Unlock()
	if i.r.Float64() >= i.cfg.Rate {
		return false
	}
	i.n++
	return true
}

func (i *Injector) Call(userID int) error {
	if !i.cfg.Enabled() || !i.cfg.InGroup(userID) || !i.hit() {
		return i.next(userID)
	}
	return ErrInjected
}

func (i *Injector) Injected() int {
	i.mu.Lock()
	defer i.mu.Unlock()
	return i.n
}
