package exercise

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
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

func Sign(secret []byte, g Grant) string {
	mac := hmac.New(sha256.New, secret)
	// %q đặt mỗi chuỗi trong dấu nháy, nên ranh giới giữa các field không nhập nhằng.
	fmt.Fprintf(mac, "%q %q %d %d", g.Key, g.ContentType, g.MaxSize, g.Expires.Unix())
	return hex.EncodeToString(mac.Sum(nil))
}

func Accept(secret []byte, g Grant, sig string, up Upload, now time.Time) error {
	switch {
	case !hmac.Equal([]byte(sig), []byte(Sign(secret, g))):
		return ErrSignature
	case !now.Before(g.Expires):
		return ErrExpired
	case up.Key != g.Key || up.ContentType != g.ContentType:
		return ErrMismatch
	case up.Size <= 0 || up.Size > g.MaxSize:
		return ErrSize
	}
	return nil
}
