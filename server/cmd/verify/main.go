// Command verify checks lessons: go run ./cmd/verify [lessonId...]
package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"os/signal"
	"path/filepath"

	"santap/internal/judge"
	"santap/internal/verify"
)

func main() {
	contentDir := flag.String("content", envOr("CONTENT_DIR", "../content"), "content folder")
	monsportDir := flag.String("monsport", envOr("MONSPORT_DIR", findMonsport()), "MONSPORT repo (read only); empty skips the quote check")
	flag.Parse()

	if *monsportDir == "" {
		fmt.Fprintln(os.Stderr, "verify: không thấy repo MONSPORT (đặt MONSPORT_DIR hoặc để MON-Sport cạnh san-tap); bỏ qua kiểm trích dẫn MONSPORT")
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()

	v := &verify.Verifier{
		ContentDir:  *contentDir,
		MonsportDir: *monsportDir,
		Runner:      judge.New(judge.Config{GoBin: os.Getenv("GO_BIN"), Concurrency: 6}),
	}
	findings, err := v.Lessons(ctx, flag.Args()...)
	for _, f := range findings {
		fmt.Println(f)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "verify:", err)
		os.Exit(2)
	}
	if len(findings) > 0 {
		os.Exit(1)
	}
	fmt.Println("ok")
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// findMonsport looks for a MON-Sport clone next to this repo, so each member
// can keep both repos side by side wherever they like. Empty when absent.
func findMonsport() string {
	for _, p := range []string{"../../MON-Sport", "../MON-Sport"} {
		if st, err := os.Stat(p); err == nil && st.IsDir() {
			abs, _ := filepath.Abs(p)
			return abs
		}
	}
	return ""
}
