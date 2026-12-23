package exercise

import (
	"crypto/sha256"
	"encoding/hex"
)

const DefaultIterations = 1000

type Hasher struct{ Iterations int }

// Sửa ba hàm này.
func (h Hasher) Hash(password string) (string, error) {
	sum := sha256.Sum256([]byte(password))
	return hex.EncodeToString(sum[:]), nil
}

func Verify(stored, password string) bool {
	sum := sha256.Sum256([]byte(password))
	return stored == hex.EncodeToString(sum[:])
}

func (h Hasher) NeedsRehash(stored string) bool {
	return false
}
