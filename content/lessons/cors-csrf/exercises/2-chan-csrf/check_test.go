package exercise

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

var guard = &Guard{Key: []byte("khoa-test"), Trusted: map[string]bool{"https://santap.vn": true}}

func send(method, session, token, site, origin string) int {
	r := httptest.NewRequest(method, "https://api.santap.vn/bookings/1/cancel", nil)
	if session != "" {
		r.AddCookie(&http.Cookie{Name: "session", Value: session})
	}
	for k, v := range map[string]string{"X-CSRF-Token": token, "Sec-Fetch-Site": site, "Origin": origin} {
		if v != "" {
			r.Header.Set(k, v)
		}
	}
	w := httptest.NewRecorder()
	guard.Protect(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(204) })).ServeHTTP(w, r)
	return w.Code
}

func TestCSRF(t *testing.T) {
	t.Run("token đúng dạng và mỗi lần một khác", func(t *testing.T) {
		a, b := guard.Token("s1"), guard.Token("s1")
		nonce, sig, ok := strings.Cut(a, ".")
		mac := hmac.New(sha256.New, guard.Key)
		mac.Write([]byte("s1!" + nonce))
		if !ok || len(nonce) < 16 || sig != hex.EncodeToString(mac.Sum(nil)) {
			t.Errorf("Muốn nonce.sig với sig là HMAC hex của sessionID!nonce, nhận %q", a)
		}
		if a == b {
			t.Errorf("Hai lần gọi phải cho hai token khác nhau")
		}
	})
	t.Run("request hợp lệ đi qua", func(t *testing.T) {
		tok := guard.Token("s1")
		for _, c := range [][2]string{{"same-origin", "https://api.santap.vn"}, {"none", ""}, {"same-site", "https://santap.vn"}, {"", "https://api.santap.vn"}, {"", ""}} {
			if got := send("POST", "s1", tok, c[0], c[1]); got != 204 {
				t.Errorf("Sec-Fetch-Site=%q Origin=%q: muốn 204, nhận %d", c[0], c[1], got)
			}
		}
	})
	t.Run("nguồn lạ bị chặn dù có token đúng", func(t *testing.T) {
		tok := guard.Token("s1")
		for _, c := range [][2]string{{"cross-site", "https://trang-la.example"}, {"same-site", "https://blog.santap.vn"}, {"", "https://trang-la.example"}, {"", "null"}} {
			for _, m := range []string{"POST", "PUT", "PATCH", "DELETE"} {
				if got := send(m, "s1", tok, c[0], c[1]); got != 403 {
					t.Errorf("%s Sec-Fetch-Site=%q Origin=%q: muốn 403, nhận %d", m, c[0], c[1], got)
				}
			}
		}
	})
	t.Run("token sai hoặc của phiên khác bị chặn", func(t *testing.T) {
		other := guard.Token("s2")
		tok := guard.Token("s1")
		for name, c := range map[string][2]string{
			"token của phiên khác": {"s1", other},
			"không có token":       {"s1", ""},
			"token bị sửa":         {"s1", "x" + tok},
			"token bịa":            {"s1", "abc.def"},
			"không có cookie":      {"", tok},
		} {
			if got := send("POST", c[0], c[1], "same-origin", ""); got != 403 {
				t.Errorf("%s: muốn 403, nhận %d. Token phải gắn với phiên.", name, got)
			}
		}
	})
	t.Run("method an toàn không cần token", func(t *testing.T) {
		for _, m := range []string{"GET", "HEAD", "OPTIONS"} {
			if got := send(m, "", "", "cross-site", "https://trang-la.example"); got != 204 {
				t.Errorf("%s: muốn 204, nhận %d", m, got)
			}
		}
	})
}
