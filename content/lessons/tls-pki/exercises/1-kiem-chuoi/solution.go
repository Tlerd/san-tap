package exercise

import (
	"crypto/x509"
	"errors"
	"fmt"
	"time"
)

var (
	ErrExpired   = errors.New("chứng chỉ ngoài hạn dùng")
	ErrName      = errors.New("chứng chỉ không dành cho tên này")
	ErrUntrusted = errors.New("không tin được chuỗi chứng chỉ")
)

// Check kiểm chuỗi server gửi: chain[0] là leaf.
func Check(chain []*x509.Certificate, roots *x509.CertPool, host string, now time.Time) error {
	if len(chain) == 0 {
		return ErrUntrusted
	}
	if host == "" {
		return ErrName
	}
	inters := x509.NewCertPool()
	for _, c := range chain[1:] {
		inters.AddCert(c)
	}
	_, err := chain[0].Verify(x509.VerifyOptions{Roots: roots, Intermediates: inters, DNSName: host, CurrentTime: now})
	if err == nil {
		return nil
	}
	if _, ok := errors.AsType[x509.HostnameError](err); ok {
		return fmt.Errorf("%w: %w", ErrName, err)
	}
	if e, ok := errors.AsType[x509.CertificateInvalidError](err); ok && e.Reason == x509.Expired {
		return fmt.Errorf("%w: %w", ErrExpired, err)
	}
	return fmt.Errorf("%w: %w", ErrUntrusted, err)
}
