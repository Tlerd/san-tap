package exercise

import (
	"crypto/tls"
	"crypto/x509"
)

// ServerConfig cho API nội bộ dùng mTLS.
func ServerConfig(cert tls.Certificate, clientCAs *x509.CertPool, allowed []string) *tls.Config {
	return &tls.Config{Certificates: []tls.Certificate{cert}}
}

// ClientConfig cho service gọi API đó.
func ClientConfig(cert tls.Certificate, roots *x509.CertPool, serverName string) *tls.Config {
	return &tls.Config{InsecureSkipVerify: true}
}
