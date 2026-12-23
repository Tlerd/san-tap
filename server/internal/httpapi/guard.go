package httpapi

import (
	"mime"
	"net"
	"net/http"
	"runtime/debug"
	"slices"
	"strings"
)

const maxBody = 256 << 10

// guard protects a server that executes code: only the learner's own pages may
// call it. The Host check stops DNS rebinding, the Origin and Content-Type
// checks stop cross-site requests.
func guard(cfg Config, next http.Handler) http.Handler {
	hosts := append([]string{"localhost", "127.0.0.1", "::1"}, cfg.AllowedHosts...)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !hostAllowed(hosts, r.Host) {
			writeError(w, http.StatusForbidden, "Địa chỉ này không được phép. Hãy mở app bằng http://localhost.")
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		origin := r.Header.Get("Origin")
		allowed := slices.Contains(cfg.AllowedOrigins, origin)
		w.Header().Add("Vary", "Origin")
		if allowed {
			w.Header().Set("Access-Control-Allow-Origin", origin)
		}
		switch r.Method {
		case http.MethodGet, http.MethodHead:
		case http.MethodOptions:
			if !allowed {
				writeError(w, http.StatusForbidden, "Trang web này không được gọi máy chủ.")
				return
			}
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
			w.Header().Set("Access-Control-Max-Age", "600")
			w.WriteHeader(http.StatusNoContent)
			return
		default:
			if origin != "" && !allowed && origin != "http://"+r.Host && origin != "https://"+r.Host {
				writeError(w, http.StatusForbidden, "Trang web này không được gọi máy chủ. Thêm nó vào ALLOWED_ORIGINS nếu đó là app của bạn.")
				return
			}
			if media, _, err := mime.ParseMediaType(r.Header.Get("Content-Type")); err != nil || media != "application/json" {
				writeError(w, http.StatusUnsupportedMediaType, "Hãy gửi dữ liệu với Content-Type: application/json.")
				return
			}
		}
		r.Body = http.MaxBytesReader(w, r.Body, maxBody)
		next.ServeHTTP(w, r)
	})
}

// hostAllowed accepts an entry that matches the host with or without its port.
func hostAllowed(allowed []string, hostport string) bool {
	host, _, err := net.SplitHostPort(hostport)
	if err != nil {
		host = strings.TrimSuffix(strings.TrimPrefix(hostport, "["), "]")
	}
	return slices.ContainsFunc(allowed, func(a string) bool {
		return strings.EqualFold(a, host) || strings.EqualFold(a, hostport)
	})
}

func (a *api) recoverPanic(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if p := recover(); p != nil {
				a.log.Error("panic", "path", r.URL.Path, "panic", p, "stack", string(debug.Stack()))
				writeError(w, http.StatusInternalServerError, "Máy chủ gặp lỗi. Hãy xem cửa sổ đang chạy máy chủ để biết lý do.")
			}
		}()
		next.ServeHTTP(w, r)
	})
}
