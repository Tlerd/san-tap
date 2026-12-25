package exercise

import (
	"crypto/x509"
	"errors"
	"time"
)

var (
	ErrExpired   = errors.New("chứng chỉ ngoài hạn dùng")
	ErrName      = errors.New("chứng chỉ không dành cho tên này")
	ErrUntrusted = errors.New("không tin được chuỗi chứng chỉ")
)

// Check kiểm chuỗi server gửi: chain[0] là leaf.
func Check(chain []*x509.Certificate, roots *x509.CertPool, host string, now time.Time) error {
	if now.After(chain[0].NotAfter) {
		return ErrExpired
	}
	return nil
}
