package exercise

import (
	"errors"
	"sync"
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

type state int

const (
	closed state = iota
	open
	halfOpen
)

type Breaker struct {
	cfg Config

	mu       sync.Mutex
	state    state
	gen      int
	results  []bool // true là lỗi
	openedAt time.Time
	sent     int
	passed   int
}

func New(cfg Config) *Breaker { return &Breaker{cfg: cfg} }

func (b *Breaker) to(s state) {
	b.state, b.results, b.sent, b.passed = s, nil, 0, 0
	b.gen++
	if s == open {
		b.openedAt = b.cfg.Now()
	}
}

func (b *Breaker) allow() (int, bool) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.state == open && !b.cfg.Now().Before(b.openedAt.Add(b.cfg.OpenFor)) {
		b.to(halfOpen)
	}
	switch b.state {
	case open:
		return 0, false
	case halfOpen:
		if b.sent >= b.cfg.Trials {
			return 0, false
		}
		b.sent++
	}
	return b.gen, true
}

func (b *Breaker) record(gen int, failed bool) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if gen != b.gen {
		return
	}
	if b.state == halfOpen {
		if failed {
			b.to(open)
		} else if b.passed++; b.passed >= b.cfg.Trials {
			b.to(closed)
		}
		return
	}
	b.results = append(b.results, failed)
	if len(b.results) > b.cfg.Window {
		b.results = b.results[1:]
	}
	failures := 0
	for _, f := range b.results {
		if f {
			failures++
		}
	}
	if len(b.results) >= b.cfg.MinCalls && float64(failures) >= b.cfg.Threshold*float64(len(b.results)) {
		b.to(open)
	}
}

func (b *Breaker) Do(fn func() error) error {
	gen, ok := b.allow()
	if !ok {
		return ErrOpen
	}
	err := fn()
	b.record(gen, err != nil && !errors.Is(err, ErrRejected))
	return err
}
