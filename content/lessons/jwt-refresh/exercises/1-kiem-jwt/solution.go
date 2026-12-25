package exercise

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"time"
)

var ErrToken = errors.New("token không hợp lệ")

type Claims struct {
	Subject  string `json:"sub"`
	Issuer   string `json:"iss"`
	Audience string `json:"aud"`
	Expires  int64  `json:"exp"`
}

func decode(part string, v any) error {
	raw, err := base64.RawURLEncoding.DecodeString(part)
	if err != nil {
		return err
	}
	return json.Unmarshal(raw, v)
}

// Verify chỉ nhận HS256 với khóa đã biết.
func Verify(token string, keys map[string][]byte, now time.Time) (Claims, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return Claims{}, ErrToken
	}
	var h struct{ Alg, Kid string }
	if decode(parts[0], &h) != nil || h.Alg != "HS256" {
		return Claims{}, ErrToken
	}
	key, ok := keys[h.Kid]
	if !ok {
		return Claims{}, ErrToken
	}
	sig, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil {
		return Claims{}, ErrToken
	}
	mac := hmac.New(sha256.New, key)
	mac.Write([]byte(parts[0] + "." + parts[1]))
	if !hmac.Equal(sig, mac.Sum(nil)) {
		return Claims{}, ErrToken
	}
	var c Claims
	if decode(parts[1], &c) != nil || c.Issuer != "datsan" || c.Audience != "api" || now.Unix() >= c.Expires {
		return Claims{}, ErrToken
	}
	return c, nil
}
