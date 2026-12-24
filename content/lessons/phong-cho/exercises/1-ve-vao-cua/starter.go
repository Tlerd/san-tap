package exercise

import (
	"errors"
	"fmt"
	"strings"
	"time"
)

var (
	ErrBadToken = errors.New("vé không hợp lệ")
	ErrExpired  = errors.New("vé đã hết hạn")
)

func Sign(secret []byte, event, user string, exp time.Time) string {
	return fmt.Sprintf("%s|%s|%d", event, user, exp.Unix())
}

func Verify(secret []byte, token, event, user string, now time.Time) error {
	if !strings.HasPrefix(token, event+"|"+user+"|") {
		return ErrBadToken
	}
	return nil
}
