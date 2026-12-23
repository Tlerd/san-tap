package exercise

import (
	"context"
	"net"
	"net/http"
	"sync/atomic"
	"time"
)

// Serve chạy app cho tới khi ctx bị hủy.
func Serve(ctx context.Context, ln net.Listener, app http.Handler, drain, grace time.Duration) error {
	var stopping atomic.Bool
	mux := http.NewServeMux()
	mux.HandleFunc("/livez", func(w http.ResponseWriter, r *http.Request) {})
	mux.HandleFunc("/readyz", func(w http.ResponseWriter, r *http.Request) {
		if stopping.Load() {
			w.WriteHeader(http.StatusServiceUnavailable)
		}
	})
	mux.Handle("/", app)

	srv := &http.Server{Handler: mux}
	failed := make(chan error, 1)
	go func() { failed <- srv.Serve(ln) }()
	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}

	stopping.Store(true)
	time.Sleep(drain)
	shutdownCtx, cancel := context.WithTimeout(context.Background(), grace)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		srv.Close()
		return err
	}
	return nil
}
