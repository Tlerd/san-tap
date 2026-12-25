package exercise

import (
	"crypto/hmac"
	"crypto/sha1"
	"encoding/binary"
	"fmt"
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
}

// Verify hiện chỉ nhận đúng bước hiện tại và nhận đi nhận lại.
func (v *Verifier) Verify(code string, now time.Time) bool {
	return code == Code(v.Secret, uint64(now.Unix()/30), v.Digits)
}
