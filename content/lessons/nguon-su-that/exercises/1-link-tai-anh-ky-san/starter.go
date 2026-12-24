package exercise

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"time"
)

var (
	ErrSignature = errors.New("chữ ký sai")
	ErrExpired   = errors.New("link đã hết hạn")
	ErrMismatch  = errors.New("file không đúng khóa hoặc loại")
	ErrSize      = errors.New("kích thước không hợp lệ")
)

type Grant struct {
	Key         string
	ContentType string
	MaxSize     int
	Expires     time.Time
}

type Upload struct {
	Key         string
	ContentType string
	Size        int
}

// Bản này chỉ ký khóa.
func Sign(secret []byte, g Grant) string {
	mac := hmac.New(sha256.New, secret)
	mac.Write([]byte(g.Key))
	return hex.EncodeToString(mac.Sum(nil))
}

func Accept(secret []byte, g Grant, sig string, up Upload, now time.Time) error {
	if sig != Sign(secret, g) {
		return ErrSignature
	}
	return nil
}
