package exercise

import (
	"context"
	"net"
	"net/http"
	"time"
)

// Serve chạy app cho tới khi ctx bị hủy.
func Serve(ctx context.Context, ln net.Listener, app http.Handler, drain, grace time.Duration) error {
	srv := &http.Server{Handler: app}
	go srv.Serve(ln)
	<-ctx.Done()
	// Close cắt mọi kết nối ngay lập tức. Người đang đặt sân nhận gì?
	return srv.Close()
}
