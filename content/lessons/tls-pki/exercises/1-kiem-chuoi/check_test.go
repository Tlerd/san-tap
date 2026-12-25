package exercise

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"crypto/x509/pkix"
	"errors"
	"math/big"
	"testing"
	"time"
)

var now = time.Date(2030, 6, 1, 12, 0, 0, 0, time.UTC)

type ca struct {
	cert *x509.Certificate
	key  *ecdsa.PrivateKey
}

var serial int64

func issue(t *testing.T, parent *ca, name string, isCA bool, from, to time.Time) ca {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	serial++
	tpl := &x509.Certificate{SerialNumber: big.NewInt(serial), Subject: pkix.Name{CommonName: name}, NotBefore: from, NotAfter: to, BasicConstraintsValid: true}
	if isCA {
		tpl.IsCA, tpl.KeyUsage = true, x509.KeyUsageCertSign
	} else {
		tpl.DNSNames = []string{name}
		tpl.ExtKeyUsage = []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}
	}
	signer, signerKey := tpl, key
	if parent != nil {
		signer, signerKey = parent.cert, parent.key
	}
	der, err := x509.CreateCertificate(rand.Reader, tpl, signer, &key.PublicKey, signerKey)
	if err != nil {
		t.Fatal(err)
	}
	cert, err := x509.ParseCertificate(der)
	if err != nil {
		t.Fatal(err)
	}
	return ca{cert, key}
}

func TestCheck(t *testing.T) {
	day := 24 * time.Hour
	root := issue(t, nil, "root thử", true, now.Add(-400*day), now.Add(400*day))
	inter := issue(t, &root, "inter thử", true, now.Add(-200*day), now.Add(200*day))
	leaf := issue(t, &inter, "api.san.example", false, now.Add(-10*day), now.Add(30*day))
	roots := x509.NewCertPool()
	roots.AddCert(root.cert)
	chain := []*x509.Certificate{leaf.cert, inter.cert}

	check := func(t *testing.T, chain []*x509.Certificate, host string, at time.Time, want error) {
		t.Helper()
		defer func() {
			if r := recover(); r != nil {
				t.Errorf("panic: %v", r)
			}
		}()
		err := Check(chain, roots, host, at)
		if want == nil {
			if err != nil {
				t.Errorf("Muốn nil, nhận %v. Đưa intermediate và CurrentTime vào VerifyOptions", err)
			}
		} else if !errors.Is(err, want) {
			t.Errorf("Muốn lỗi %q, nhận %v", want, err)
		}
	}

	t.Run("chuỗi đúng được nhận", func(t *testing.T) { check(t, chain, "api.san.example", now, nil) })
	t.Run("sai tên", func(t *testing.T) { check(t, chain, "pay.san.example", now, ErrName) })
	t.Run("tên rỗng không được bỏ qua kiểm tra", func(t *testing.T) { check(t, chain, "", now, ErrName) })
	t.Run("hết hạn", func(t *testing.T) { check(t, chain, "api.san.example", now.Add(31*day), ErrExpired) })
	t.Run("chưa tới hạn", func(t *testing.T) { check(t, chain, "api.san.example", now.Add(-11*day), ErrExpired) })
	t.Run("thiếu intermediate", func(t *testing.T) { check(t, chain[:1], "api.san.example", now, ErrUntrusted) })
	t.Run("root lạ dù server gửi kèm", func(t *testing.T) {
		evil := issue(t, nil, "root giả", true, now.Add(-400*day), now.Add(400*day))
		fake := issue(t, &evil, "api.san.example", false, now.Add(-day), now.Add(30*day))
		check(t, []*x509.Certificate{fake.cert, evil.cert}, "api.san.example", now, ErrUntrusted)
	})
	t.Run("chuỗi rỗng", func(t *testing.T) { check(t, nil, "api.san.example", now, ErrUntrusted) })
}
