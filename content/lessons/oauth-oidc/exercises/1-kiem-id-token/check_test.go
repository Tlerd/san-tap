package exercise

import (
	"errors"
	"testing"
	"time"
)

var now = time.Unix(1_800_000_000, 0)

var cfg = Config{Issuer: "https://accounts.google.com", ClientID: "dat-san", Nonce: "n-1"}

func good() Claims {
	return Claims{Issuer: cfg.Issuer, Subject: "s-7", Email: "an@example.com", EmailVerified: true,
		Nonce: "n-1", Audience: []string{"dat-san"}, Expires: now.Add(time.Hour)}
}

func TestIDToken(t *testing.T) {
	t.Run("token đúng được nhận", func(t *testing.T) {
		if err := CheckClaims(good(), cfg, now); err != nil {
			t.Errorf("muốn nil, nhận %v", err)
		}
	})

	t.Run("sai issuer, audience, nonce hay hết hạn đều bị từ chối", func(t *testing.T) {
		cases := map[string]func(c *Claims){
			"issuer giả":        func(c *Claims) { c.Issuer += ".evil.example" },
			"audience của game": func(c *Claims) { c.Audience = []string{"game"} },
			"thêm audience lạ":  func(c *Claims) { c.Audience = []string{"dat-san", "game"} },
			"không có audience": func(c *Claims) { c.Audience = nil },
			"nonce khác":        func(c *Claims) { c.Nonce = "n-2" },
			"đúng mốc hết hạn":  func(c *Claims) { c.Expires = now },
		}
		for name, change := range cases {
			c := good()
			change(&c)
			if err := CheckClaims(c, cfg, now); !errors.Is(err, ErrBadToken) {
				t.Errorf("%s: muốn ErrBadToken, nhận %v", name, err)
			}
		}
	})

	t.Run("không gửi nonce thì không được coi là khớp", func(t *testing.T) {
		c := good()
		c.Nonce = ""
		bare := cfg
		bare.Nonce = ""
		if err := CheckClaims(c, bare, now); !errors.Is(err, ErrBadToken) {
			t.Errorf("hai nonce cùng rỗng: muốn ErrBadToken, nhận %v", err)
		}
	})

	accounts := []Account{
		{ID: 1, Email: "an@example.com"},
		{ID: 2, Email: "cu@example.com", Links: []Link{{Issuer: cfg.Issuer, Subject: "s-7"}}},
	}

	t.Run("tìm theo issuer và sub dù email đã đổi", func(t *testing.T) {
		id, err := Resolve(accounts, good())
		if id != 2 || err != nil {
			t.Errorf("muốn tài khoản 2 (cùng sub), nhận %d, %v", id, err)
		}
	})

	t.Run("email trùng không đủ để đăng nhập", func(t *testing.T) {
		c := good()
		c.Subject = "s-9"
		if id, err := Resolve(accounts, c); !errors.Is(err, ErrNeedsLink) {
			t.Errorf("muốn ErrNeedsLink, nhận id %d, %v", id, err)
		}
		c.EmailVerified = false
		if id, err := Resolve(accounts, c); !errors.Is(err, ErrUnknown) {
			t.Errorf("email chưa xác minh: muốn ErrUnknown, nhận id %d, %v", id, err)
		}
	})

	t.Run("sub giống ở issuer khác là người khác", func(t *testing.T) {
		c := good()
		c.Issuer, c.Email = "https://login.other.example", "x@example.com"
		if id, err := Resolve(accounts, c); !errors.Is(err, ErrUnknown) {
			t.Errorf("muốn ErrUnknown, nhận id %d, %v", id, err)
		}
	})
}
