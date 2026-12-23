package exercise

import "time"

type Limiter struct {
	rate  float64
	burst int
	now   func() time.Time
}

func New(rate float64, burst int, now func() time.Time) *Limiter {
	return &Limiter{rate: rate, burst: burst, now: now}
}

func (l *Limiter) Allow(key string) (bool, time.Duration) {
	// TODO: token bucket cho từng key.
	return true, 0
}
