package main

import (
	"context"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"time"
)

// bundle describes a release folder: the program sits next to web/, content/
// and runtime/ (a Go and a Node toolchain for the judge). A plain checkout has
// no such folder, so dir is empty and every default stays as before.
type bundle struct {
	dir string
}

func findBundle() bundle {
	exe, err := os.Executable()
	if err != nil {
		return bundle{}
	}
	if real, err := filepath.EvalSymlinks(exe); err == nil {
		exe = real
	}
	dir := filepath.Dir(exe)
	if _, err := os.Stat(filepath.Join(dir, "content", "tracks.json")); err != nil {
		return bundle{}
	}
	return bundle{dir: dir}
}

func (b bundle) ok() bool { return b.dir != "" }

func (b bundle) path(parts ...string) string {
	return filepath.Join(append([]string{b.dir}, parts...)...)
}

// dbPath keeps progress in the user's config folder, so a new release that
// replaces the folder does not lose it, and a read-only folder still works.
func (b bundle) dbPath() string {
	base, err := os.UserConfigDir()
	if err != nil {
		return b.path("data", "santap.db")
	}
	return filepath.Join(base, "SanTap", "santap.db")
}

// tool returns the bundled binary when it exists, otherwise "" (PATH is used).
func (b bundle) tool(candidates ...string) string {
	for _, c := range candidates {
		p := b.path(c)
		if runtime.GOOS == "windows" {
			p += ".exe"
		}
		if st, err := os.Stat(p); err == nil && !st.IsDir() {
			return p
		}
	}
	return ""
}

func (b bundle) goBin() string { return b.tool("runtime/go/bin/go") }

func (b bundle) nodeBin() string { return b.tool("runtime/node/bin/node", "runtime/node/node") }

// alreadyRunning reports whether a Sân Tập server answers on addr.
func alreadyRunning(addr string) bool {
	client := http.Client{Timeout: time.Second}
	res, err := client.Get("http://" + addr + "/api/health")
	if err != nil {
		return false
	}
	res.Body.Close()
	return res.StatusCode == http.StatusOK
}

// openBrowser opens url in the default browser. Failure is not fatal: the
// console still prints the address.
func openBrowser(url string) {
	if os.Getenv("NO_BROWSER") != "" {
		return
	}
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	case "darwin":
		cmd = exec.Command("open", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	_ = cmd.Start()
}

// waitAndOpen opens the browser once the server answers, for at most 10 s.
func waitAndOpen(ctx context.Context, addr string) {
	for i := 0; i < 40; i++ {
		if ctx.Err() != nil {
			return
		}
		if alreadyRunning(addr) {
			openBrowser("http://" + addr)
			return
		}
		time.Sleep(250 * time.Millisecond)
	}
}
