package exercise

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"testing"
	"time"
)

var (
	now  = time.Unix(1_800_000_000, 0)
	keys = map[string][]byte{"k1": []byte("khoa-thu-mot-rat-dai-va-ngau-nhien"), "k2": []byte("khoa-thu-hai-rat-dai-va-ngau-nhien")}
)

const (
	goodHeader = `{"alg":"HS256","kid":"k1"}`
	goodClaims = `{"sub":"7","iss":"datsan","aud":"api","exp":1800000900}`
)

func b64(s string) string { return base64.RawURLEncoding.EncodeToString([]byte(s)) }

func sign(header, claims string, key []byte) string {
	in := b64(header) + "." + b64(claims)
	m := hmac.New(sha256.New, key)
	m.Write([]byte(in))
	return in + "." + base64.RawURLEncoding.EncodeToString(m.Sum(nil))
}

func reject(t *testing.T, name, token string) {
	t.Helper()
	if c, err := Verify(token, keys, now); !errors.Is(err, ErrToken) {
		t.Errorf("%s: muốn ErrToken, nhận claims %+v, lỗi %v", name, c, err)
	}
}

func TestVerify(t *testing.T) {
	t.Run("token đúng được nhận với cả hai khóa", func(t *testing.T) {
		for kid, key := range keys {
			c, err := Verify(sign(`{"alg":"HS256","kid":"`+kid+`"}`, goodClaims, key), keys, now)
			if err != nil || c.Subject != "7" {
				t.Errorf("%s: muốn sub 7, nhận %+v, %v", kid, c, err)
			}
		}
	})

	t.Run("thuật toán do server chốt", func(t *testing.T) {
		reject(t, "alg none", b64(`{"alg":"none","kid":"k1"}`)+"."+b64(goodClaims)+".")
		reject(t, "alg lạ có chữ ký HMAC đúng", sign(`{"alg":"HS512","kid":"k1"}`, goodClaims, keys["k1"]))
		reject(t, "thiếu chữ ký", b64(goodHeader)+"."+b64(goodClaims))
	})

	t.Run("kid lạ và chữ ký sai bị từ chối", func(t *testing.T) {
		reject(t, "kid lạ", sign(`{"alg":"HS256","kid":"k9"}`, goodClaims, []byte{}))
		reject(t, "khóa của kid khác", sign(goodHeader, goodClaims, keys["k2"]))
		good := sign(goodHeader, goodClaims, keys["k1"])
		forged := b64(goodHeader) + "." + b64(`{"sub":"1","iss":"datsan","aud":"api","exp":1800000900}`) + good[len(b64(goodHeader))+1+len(b64(goodClaims)):]
		reject(t, "payload bị sửa", forged)
	})

	t.Run("sai issuer, audience hoặc hết hạn bị từ chối", func(t *testing.T) {
		for name, claims := range map[string]string{
			"issuer khác":      `{"sub":"7","iss":"khac","aud":"api","exp":1800000900}`,
			"cho dịch vụ khác": `{"sub":"7","iss":"datsan","aud":"admin","exp":1800000900}`,
			"đúng mốc hạn":     `{"sub":"7","iss":"datsan","aud":"api","exp":1800000000}`,
			"không có exp":     `{"sub":"7","iss":"datsan","aud":"api"}`,
		} {
			reject(t, name, sign(goodHeader, claims, keys["k1"]))
		}
	})
}
