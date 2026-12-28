// Command santap is the server of the learning app. Run it from server/, or
// double-click it inside a release folder (see portable.go).
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"santap/internal/content"
	"santap/internal/httpapi"
	"santap/internal/judge"
	"santap/internal/learn"
	"santap/internal/store"
)

func main() {
	log := slog.New(slog.NewTextHandler(os.Stderr, nil))
	if err := run(log); err != nil {
		log.Error("server stopped", "err", err)
		os.Exit(1)
	}
}

// run is the composition root: it builds every part and connects them.
func run(log *slog.Logger) error {
	option := func(name, env, fallback, usage string) *string {
		if v := os.Getenv(env); v != "" {
			fallback = v
		}
		return flag.String(name, fallback, usage+" (env "+env+")")
	}
	pack := findBundle()
	defContent, defWeb, defDB := "../content", "../app/dist", "data/santap.db"
	if pack.ok() {
		defContent, defWeb, defDB = pack.path("content"), pack.path("web"), pack.dbPath()
	}
	addr := option("addr", "ADDR", "127.0.0.1:8088", "listen address")
	contentDir := option("content", "CONTENT_DIR", defContent, "content folder")
	webDir := option("web", "WEB_DIR", defWeb, "built web app")
	dbPath := option("db", "DB_PATH", defDB, "SQLite file")
	origins := option("origins", "ALLOWED_ORIGINS", "http://localhost:8081", "extra web origins, comma separated")
	hosts := option("hosts", "ALLOWED_HOSTS", "", "extra Host names, comma separated")
	flag.Parse()

	if _, err := content.LoadTracks(*contentDir); err != nil {
		return fmt.Errorf("content folder %q (run from server/ or set CONTENT_DIR): %w", *contentDir, err)
	}
	if pack.ok() && alreadyRunning(*addr) {
		log.Info("Sân Tập đang chạy rồi, mở trình duyệt", "url", "http://"+*addr)
		openBrowser("http://" + *addr)
		return nil
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	db, err := store.Open(ctx, *dbPath)
	if err != nil {
		return err
	}
	defer db.Close()

	library := content.NewLibrary(*contentDir, time.Now, log)
	library.Snapshot() // báo lỗi bài học ngay khi khởi động
	service := learn.NewService(library, db, judge.New(judge.Config{GoBin: firstOf(os.Getenv("GO_BIN"), pack.goBin()), NodeBin: firstOf(os.Getenv("NODE_BIN"), pack.nodeBin())}), time.Now)
	handler := httpapi.New(service, httpapi.Config{
		WebDir: *webDir, AllowedOrigins: list(*origins), AllowedHosts: list(*hosts),
	}, log)

	listener, err := net.Listen("tcp", *addr)
	if err != nil {
		return err
	}
	if tcp, ok := listener.Addr().(*net.TCPAddr); ok && !tcp.IP.IsLoopback() {
		log.Warn("listening beyond this machine: anyone who can reach this port can run code here", "addr", *addr)
	}

	// Huỷ context này sẽ dừng các bài đang chấm khi tắt máy chủ quá lâu.
	requests, cancelRequests := context.WithCancel(context.Background())
	defer cancelRequests()
	server := &http.Server{
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       30 * time.Second,
		IdleTimeout:       2 * time.Minute,
		BaseContext:       func(net.Listener) context.Context { return requests },
	}
	served := make(chan error, 1)
	go func() { served <- server.Serve(listener) }()
	log.Info("listening", "url", "http://"+listener.Addr().String())
	if pack.ok() {
		fmt.Println("Sân Tập đang chạy: http://" + listener.Addr().String() + "  (đóng cửa sổ này để tắt)")
		go waitAndOpen(ctx, listener.Addr().String())
	}

	select {
	case err := <-served:
		return err
	case <-ctx.Done():
	}
	log.Info("shutting down")
	wait, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := server.Shutdown(wait); err != nil {
		cancelRequests()
		time.Sleep(time.Second) // cho bài đang chấm dọn thư mục tạm
		_ = server.Close()
	}
	if err := <-served; !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

func list(s string) []string {
	var out []string
	for _, v := range strings.Split(s, ",") {
		if v = strings.TrimRight(strings.TrimSpace(v), "/"); v != "" {
			out = append(out, v)
		}
	}
	return out
}

func firstOf(values ...string) string {
	for _, v := range values {
		if v != "" {
			return v
		}
	}
	return ""
}
