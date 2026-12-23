package exercise

import (
	"sync"
	"time"
)

type Receiver struct {
	secret  []byte
	now     func() time.Time
	process func(body []byte) error

	mu   sync.Mutex
	seen map[string]bool
}

func NewReceiver(secret []byte, now func() time.Time, process func([]byte) error) *Receiver {
	return &Receiver{secret: secret, now: now, process: process, seen: map[string]bool{}}
}

func (r *Receiver) Handle(id, timestamp, signatures string, body []byte) int {
	if err := r.process(body); err != nil {
		return 500
	}
	return 200
}
