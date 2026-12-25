package exercise

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"net/url"
	"strings"
)

type Guard struct {
	Key     []byte
	Trusted map[string]bool
}

func (g *Guard) sign(sessionID, nonce string) string {
	mac := hmac.New(sha256.New, g.Key)
	mac.Write([]byte(sessionID + "!" + nonce))
	return hex.EncodeToString(mac.Sum(nil))
}

func (g *Guard) Token(sessionID string) string {
	nonce := rand.Text()
	return nonce + "." + g.sign(sessionID, nonce)
}

func (g *Guard) sameOrigin(r *http.Request) bool {
	origin := r.Header.Get("Origin")
	if g.Trusted[origin] {
		return true
	}
	switch r.Header.Get("Sec-Fetch-Site") {
	case "same-origin", "none":
		return true
	case "":
		if origin == "" {
			return true
		}
		u, err := url.Parse(origin)
		return err == nil && u.Host == r.Host
	}
	return false
}

func (g *Guard) validToken(r *http.Request) bool {
	cookie, err := r.Cookie("session")
	if err != nil {
		return false
	}
	nonce, sig, ok := strings.Cut(r.Header.Get("X-CSRF-Token"), ".")
	return ok && hmac.Equal([]byte(sig), []byte(g.sign(cookie.Value, nonce)))
}

func (g *Guard) Protect(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodGet, http.MethodHead, http.MethodOptions:
		default:
			if !g.sameOrigin(r) || !g.validToken(r) {
				http.Error(w, "forbidden", http.StatusForbidden)
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}
