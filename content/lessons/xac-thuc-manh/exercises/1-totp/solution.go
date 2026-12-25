package exercise

import (
	"crypto/hmac"
	"crypto/sha1"
	"crypto/subtle"
	"encoding/binary"
	"fmt"
	"sync"
	"time"
)

// Code tính mã HOTP của một bước đếm (RFC 4226).
func Code(secret []byte, counter uint64, digits int) string {
	var msg [8]byte
	binary.BigEndian.PutUint64(msg[:], counter)
	m := hmac.New(sha1.New, secret)
	m.Write(msg[:])
	sum := m.Sum(nil)
	off := sum[len(sum)-1] & 0x0f
	n := binary.BigEndian.Uint32(sum[off:off+4]) & 0x7fffffff
	mod := uint32(1)
	for range digits {
		mod *= 10
	}
	return fmt.Sprintf("%0*d", digits, n%mod)
}

type Verifier struct {
	Secret []byte
	Digits int

	mu   sync.Mutex
	last uint64 // bước cuối đã nhận
}

// Verify nhận mã của bước hiện tại, trước hoặc sau, mỗi bước một lần.
func (v *Verifier) Verify(code string, now time.Time) bool {
	v.mu.Lock()
	defer v.mu.Unlock()
	step := uint64(now.Unix() / 30)
	for c := step - 1; c <= step+1; c++ {
		if c <= v.last {
			continue
		}
		if subtle.ConstantTimeCompare([]byte(Code(v.Secret, c, v.Digits)), []byte(code)) == 1 {
			v.last = c
			return true
		}
	}
	return false
}
