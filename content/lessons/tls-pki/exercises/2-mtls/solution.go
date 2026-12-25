package exercise

import (
	"crypto/tls"
	"crypto/x509"
	"errors"
	"slices"
)

// ServerConfig cho API nội bộ dùng mTLS.
func ServerConfig(cert tls.Certificate, clientCAs *x509.CertPool, allowed []string) *tls.Config {
	return &tls.Config{
		Certificates: []tls.Certificate{cert},
		ClientCAs:    clientCAs,
		ClientAuth:   tls.RequireAndVerifyClientCert,
		MinVersion:   tls.VersionTLS13,
		VerifyConnection: func(cs tls.ConnectionState) error {
			for _, n := range cs.PeerCertificates[0].DNSNames {
				if slices.Contains(allowed, n) {
					return nil
				}
			}
			return errors.New("service này không được gọi API")
		},
	}
}

// ClientConfig cho service gọi API đó.
func ClientConfig(cert tls.Certificate, roots *x509.CertPool, serverName string) *tls.Config {
	return &tls.Config{
		Certificates: []tls.Certificate{cert},
		RootCAs:      roots,
		ServerName:   serverName,
		MinVersion:   tls.VersionTLS13,
	}
}
