package exercise

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"time"
)

var (
	ErrBadSignature = errors.New("chữ ký webhook không đúng")
	ErrStale        = errors.New("webhook quá cũ hoặc từ tương lai")
)

// Verify hiện chỉ băm body. Ai cũng tính được giá trị này.
func Verify(secret, body []byte, ts, sig string, now time.Time) error {
	sum := sha256.Sum256(body)
	if hex.EncodeToString(sum[:]) != sig {
		return ErrBadSignature
	}
	return nil
}
