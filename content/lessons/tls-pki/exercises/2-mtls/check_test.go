package exercise

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"io"
	"math/big"
	"net"
	"testing"
	"time"
)

type authority struct {
	cert *x509.Certificate
	key  *ecdsa.PrivateKey
	pool *x509.CertPool
}

var serial int64

func newCert(t *testing.T, tpl *x509.Certificate, parent *authority) (*x509.Certificate, *ecdsa.PrivateKey) {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	serial++
	tpl.SerialNumber = big.NewInt(serial)
	tpl.NotBefore, tpl.NotAfter = time.Now().Add(-time.Hour), time.Now().Add(time.Hour)
	tpl.BasicConstraintsValid = true
	signer, signerKey := tpl, key
	if parent != nil {
		signer, signerKey = parent.cert, parent.key
	}
	der, err := x509.CreateCertificate(rand.Reader, tpl, signer, &key.PublicKey, signerKey)
	if err != nil {
		t.Fatal(err)
	}
	c, err := x509.ParseCertificate(der)
	if err != nil {
		t.Fatal(err)
	}
	return c, key
}

func newCA(t *testing.T) *authority {
	c, k := newCert(t, &x509.Certificate{Subject: pkix.Name{CommonName: "ca thử"}, IsCA: true, KeyUsage: x509.KeyUsageCertSign}, nil)
	pool := x509.NewCertPool()
	pool.AddCert(c)
	return &authority{c, k, pool}
}

func (a *authority) leaf(t *testing.T, name string) tls.Certificate {
	c, k := newCert(t, &x509.Certificate{
		Subject: pkix.Name{CommonName: name}, DNSNames: []string{name},
		ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth, x509.ExtKeyUsageClientAuth},
	}, a)
	return tls.Certificate{Certificate: [][]byte{c.Raw}, PrivateKey: k}
}

// call bắt tay thật và đọc một câu trả lời. Với TLS 1.3, server từ chối client chỉ lộ ra ở lần đọc.
func call(t *testing.T, server, client *tls.Config) error {
	t.Helper()
	if server == nil || client == nil {
		t.Fatal("cấu hình không được nil")
	}
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	done := make(chan struct{})
	go func() {
		defer close(done)
		raw, err := l.Accept()
		if err != nil {
			return
		}
		defer raw.Close()
		raw.SetDeadline(time.Now().Add(time.Second))
		c := tls.Server(raw, server)
		if c.Handshake() == nil {
			c.Write([]byte("ok"))
			c.Close()
		}
	}()
	defer func() { <-done }()
	raw, err := net.Dial("tcp", l.Addr().String())
	if err != nil {
		t.Fatal(err)
	}
	defer raw.Close()
	raw.SetDeadline(time.Now().Add(time.Second))
	c := tls.Client(raw, client)
	if err := c.Handshake(); err != nil {
		return err
	}
	_, err = io.ReadFull(c, make([]byte, 2))
	return err
}

func TestMTLS(t *testing.T) {
	ca, other := newCA(t), newCA(t)
	srv := ca.leaf(t, "refund.internal")
	allowed := []string{"booking.internal", "admin.internal"}
	server := func() *tls.Config { return ServerConfig(srv, ca.pool, allowed) }
	client := func(c tls.Certificate) *tls.Config { return ClientConfig(c, ca.pool, "refund.internal") }

	t.Run("service được phép gọi được", func(t *testing.T) {
		if err := call(t, server(), client(ca.leaf(t, "booking.internal"))); err != nil {
			t.Errorf("booking.internal phải gọi được, nhận %v", err)
		}
	})
	t.Run("client không có chứng chỉ bị từ chối", func(t *testing.T) {
		if call(t, server(), client(tls.Certificate{})) == nil {
			t.Error("Client không trình chứng chỉ mà vẫn gọi được")
		}
	})
	t.Run("chứng chỉ của CA lạ bị từ chối", func(t *testing.T) {
		if call(t, server(), client(other.leaf(t, "booking.internal"))) == nil {
			t.Error("Chứng chỉ do CA khác cấp mà vẫn gọi được")
		}
	})
	t.Run("đúng CA nhưng sai service bị từ chối", func(t *testing.T) {
		if call(t, server(), client(ca.leaf(t, "mail.internal"))) == nil {
			t.Error("mail.internal gọi được API hoàn tiền: thiếu bước phân quyền theo tên")
		}
	})
	t.Run("client từ chối server giả", func(t *testing.T) {
		fake := ServerConfig(other.leaf(t, "refund.internal"), ca.pool, allowed)
		if call(t, fake, client(ca.leaf(t, "booking.internal"))) == nil {
			t.Error("Client chấp nhận server có chứng chỉ của CA lạ. Đừng dùng InsecureSkipVerify")
		}
	})
	t.Run("client từ chối sai tên server", func(t *testing.T) {
		wrong := ServerConfig(ca.leaf(t, "mail.internal"), ca.pool, allowed)
		if call(t, wrong, client(ca.leaf(t, "booking.internal"))) == nil {
			t.Error("Server mang tên mail.internal được nhận như refund.internal")
		}
	})
	t.Run("server không nhận TLS 1.2", func(t *testing.T) {
		c := client(ca.leaf(t, "booking.internal"))
		if c != nil {
			c.MinVersion, c.MaxVersion = tls.VersionTLS12, tls.VersionTLS12
		}
		if call(t, server(), c) == nil {
			t.Error("Server nhận kết nối TLS 1.2, muốn chỉ TLS 1.3")
		}
	})
}
