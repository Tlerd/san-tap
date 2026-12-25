package exercise

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strings"
	"time"
)

var (
	ErrBadToken = errors.New("token không hợp lệ")
	ErrNoKey    = errors.New("không có khóa để ký")
)

func mac(key []byte, data string) string {
	h := hmac.New(sha256.New, key)
	h.Write([]byte(data))
	return hex.EncodeToString(h.Sum(nil))
}

type Ring struct {
	kid string
	key []byte
}

func New(kid string, key []byte) *Ring { return &Ring{kid: kid, key: key} }

func (r *Ring) Rotate(kid string, key []byte, keepOld time.Duration, now time.Time) {
	r.kid, r.key = kid, key
}

func (r *Ring) Revoke(kid string) {}

func (r *Ring) Sign(payload string) (string, error) {
	body := r.kid + "." + payload
	return body + "." + mac(r.key, body), nil
}

func (r *Ring) Verify(token string, now time.Time) (string, error) {
	p := strings.Split(token, ".")
	if len(p) != 3 || !hmac.Equal([]byte(p[2]), []byte(mac(r.key, p[0]+"."+p[1]))) {
		return "", ErrBadToken
	}
	return p[1], nil
}
