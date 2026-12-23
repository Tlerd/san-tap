package exercise

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"strconv"
	"strings"
	"sync"
	"time"
)

type Receiver struct {
	secret  []byte
	now     func() time.Time
	process func(body []byte) error

	mu   sync.Mutex
	seen map[string]bool // false: đang xử lý, true: đã xong
}

func NewReceiver(secret []byte, now func() time.Time, process func([]byte) error) *Receiver {
	return &Receiver{secret: secret, now: now, process: process, seen: map[string]bool{}}
}

func (r *Receiver) valid(id, timestamp, signatures string, body []byte) bool {
	sec, err := strconv.ParseInt(timestamp, 10, 64)
	if err != nil {
		return false
	}
	if d := r.now().Sub(time.Unix(sec, 0)); d > 5*time.Minute || d < -5*time.Minute {
		return false
	}
	mac := hmac.New(sha256.New, r.secret)
	fmt.Fprintf(mac, "%s.%s.", id, timestamp)
	mac.Write(body)
	want := mac.Sum(nil)
	for _, part := range strings.Fields(signatures) {
		enc, ok := strings.CutPrefix(part, "v1,")
		got, err := base64.StdEncoding.DecodeString(enc)
		if ok && err == nil && hmac.Equal(got, want) {
			return true
		}
	}
	return false
}

func (r *Receiver) Handle(id, timestamp, signatures string, body []byte) int {
	if !r.valid(id, timestamp, signatures, body) {
		return 401
	}
	r.mu.Lock()
	done, known := r.seen[id]
	if !known {
		r.seen[id] = false
	}
	r.mu.Unlock()
	if known {
		if done {
			return 200
		}
		return 409
	}

	err := r.process(body)

	r.mu.Lock()
	defer r.mu.Unlock()
	if err != nil {
		delete(r.seen, id)
		return 500
	}
	r.seen[id] = true
	return 200
}
