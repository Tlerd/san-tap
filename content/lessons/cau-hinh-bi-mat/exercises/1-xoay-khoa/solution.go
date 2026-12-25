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

type entry struct {
	key   []byte
	until time.Time // zero: không hạn
}

type Ring struct {
	current string
	keys    map[string]entry
}

func New(kid string, key []byte) *Ring {
	return &Ring{current: kid, keys: map[string]entry{kid: {key: key}}}
}

func (r *Ring) Rotate(kid string, key []byte, keepOld time.Duration, now time.Time) {
	if old, ok := r.keys[r.current]; ok {
		old.until = now.Add(keepOld)
		r.keys[r.current] = old
	}
	r.keys[kid] = entry{key: key}
	r.current = kid
}

func (r *Ring) Revoke(kid string) { delete(r.keys, kid) }

func (r *Ring) Sign(payload string) (string, error) {
	e, ok := r.keys[r.current]
	if !ok {
		return "", ErrNoKey
	}
	body := r.current + "." + payload
	return body + "." + mac(e.key, body), nil
}

func (r *Ring) Verify(token string, now time.Time) (string, error) {
	p := strings.Split(token, ".")
	if len(p) != 3 {
		return "", ErrBadToken
	}
	e, ok := r.keys[p[0]]
	if !ok || (!e.until.IsZero() && !now.Before(e.until)) {
		return "", ErrBadToken
	}
	if !hmac.Equal([]byte(p[2]), []byte(mac(e.key, p[0]+"."+p[1]))) {
		return "", ErrBadToken
	}
	return p[1], nil
}
