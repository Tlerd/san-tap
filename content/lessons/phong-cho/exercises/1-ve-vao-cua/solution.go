package exercise

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"
)

var (
	ErrBadToken = errors.New("vé không hợp lệ")
	ErrExpired  = errors.New("vé đã hết hạn")
)

func sum(secret []byte, event, user string, exp int64) []byte {
	mac := hmac.New(sha256.New, secret)
	fmt.Fprintf(mac, "%d:%s%d:%s%d", len(event), event, len(user), user, exp)
	return mac.Sum(nil)
}

func Sign(secret []byte, event, user string, exp time.Time) string {
	return fmt.Sprintf("%d.%s", exp.Unix(), hex.EncodeToString(sum(secret, event, user, exp.Unix())))
}

func Verify(secret []byte, token, event, user string, now time.Time) error {
	head, sig, ok := strings.Cut(token, ".")
	exp, err := strconv.ParseInt(head, 10, 64)
	got, hexErr := hex.DecodeString(sig)
	if !ok || err != nil || hexErr != nil || !hmac.Equal(got, sum(secret, event, user, exp)) {
		return ErrBadToken
	}
	if now.Unix() >= exp {
		return ErrExpired
	}
	return nil
}
