package exercise

import (
	"errors"
	"sync"
	"time"
)

var ErrTooLarge = errors.New("yêu cầu lớn hơn cả trần")

type WaitError struct{ Wait time.Duration }

func (e *WaitError) Error() string { return "hết hạn mức, thử lại sau " + e.Wait.String() }

type bucket struct {
	cap, tokens float64
	last        time.Time
}

func (b *bucket) refill(now time.Time) {
	b.tokens = min(b.cap, b.tokens+now.Sub(b.last).Seconds()*b.cap/60)
	b.last = now
}

func (b *bucket) wait(n float64) time.Duration {
	if b.tokens >= n {
		return 0
	}
	return time.Duration((n - b.tokens) / (b.cap / 60) * float64(time.Second))
}

type Budget struct {
	mu          sync.Mutex
	now         func() time.Time
	perCustomer int
	global      *bucket
	customers   map[string]*bucket
}

type Reservation struct {
	b       *Budget
	own     *bucket
	n       int
	settled bool
}

func New(global, perCustomer int, now func() time.Time) *Budget {
	return &Budget{
		now:         now,
		perCustomer: perCustomer,
		global:      &bucket{cap: float64(global), tokens: float64(global), last: now()},
		customers:   map[string]*bucket{},
	}
}

func (b *Budget) Reserve(customer string, n int) (*Reservation, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	need := float64(n)
	if need > b.global.cap || n > b.perCustomer {
		return nil, ErrTooLarge
	}
	now := b.now()
	own, ok := b.customers[customer]
	if !ok {
		own = &bucket{cap: float64(b.perCustomer), tokens: float64(b.perCustomer), last: now}
		b.customers[customer] = own
	}
	own.refill(now)
	b.global.refill(now)
	if w := max(own.wait(need), b.global.wait(need)); w > 0 {
		return nil, &WaitError{Wait: w}
	}
	own.tokens -= need
	b.global.tokens -= need
	return &Reservation{b: b, own: own, n: n}, nil
}

func (r *Reservation) Settle(used int) {
	r.b.mu.Lock()
	defer r.b.mu.Unlock()
	if r.settled {
		return
	}
	r.settled = true
	now := r.b.now()
	for _, k := range []*bucket{r.own, r.b.global} {
		k.refill(now)
		k.tokens = min(k.cap, k.tokens+float64(r.n-used))
	}
}
