package exercise

import (
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"fmt"
	"strconv"
	"strings"
)

const DefaultIterations = 600_000

const prefix = "pbkdf2-sha256"

var b64 = base64.RawStdEncoding

type Hasher struct{ Iterations int }

func (h Hasher) iterations() int {
	if h.Iterations > 0 {
		return h.Iterations
	}
	return DefaultIterations
}

func (h Hasher) Hash(password string) (string, error) {
	salt := make([]byte, 16)
	rand.Read(salt)
	iter := h.iterations()
	key, err := pbkdf2.Key(sha256.New, password, salt, iter, 32)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%s$%d$%s$%s", prefix, iter, b64.EncodeToString(salt), b64.EncodeToString(key)), nil
}

func parse(stored string) (iter int, salt, key []byte, ok bool) {
	parts := strings.Split(stored, "$")
	if len(parts) != 4 || parts[0] != prefix {
		return
	}
	iter, err1 := strconv.Atoi(parts[1])
	salt, err2 := b64.DecodeString(parts[2])
	key, err3 := b64.DecodeString(parts[3])
	ok = err1 == nil && err2 == nil && err3 == nil && iter > 0 && len(key) == 32
	return
}

func Verify(stored, password string) bool {
	iter, salt, key, ok := parse(stored)
	if !ok {
		return false
	}
	got, err := pbkdf2.Key(sha256.New, password, salt, iter, 32)
	return err == nil && subtle.ConstantTimeCompare(got, key) == 1
}

func (h Hasher) NeedsRehash(stored string) bool {
	iter, _, _, ok := parse(stored)
	return !ok || iter < h.iterations()
}
