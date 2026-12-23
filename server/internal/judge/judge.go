// Package judge runs learner code in a throwaway folder and reports test results.
//
// It runs the code with the rights of the server process. It is meant for the
// learner's own code on the learner's own machine, not for strangers.
package judge

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// Request is one submission.
type Request struct {
	Kind     string // go, file, sql, js
	File     string // name the learner code is saved as
	Code     string
	Check    string // content of the check file
	Solution string // only used by sql: it produces the expected rows
}

type TestResult struct {
	Name    string `json:"name"`
	Passed  bool   `json:"passed"`
	Message string `json:"message"`
}

type Result struct {
	Passed       bool         `json:"passed"`
	Tests        []TestResult `json:"tests"`
	CompileError *string      `json:"compileError"`
	Output       string       `json:"output"`
	TimedOut     bool         `json:"timedOut"`
	DurationMs   int64        `json:"durationMs"`
}

type Config struct {
	GoBin        string        // empty: PATH, then D:\runenv\go\bin\go.exe
	NodeBin      string        // empty: PATH
	Concurrency  int           // learner runs at once, default 2
	BuildTimeout time.Duration // default 60s
	RunTimeout   time.Duration // default 10s
}

type Judge struct {
	cfg   Config
	slots chan struct{}
}

func New(cfg Config) *Judge {
	if cfg.Concurrency <= 0 {
		cfg.Concurrency = 2
	}
	if cfg.BuildTimeout <= 0 {
		cfg.BuildTimeout = 60 * time.Second
	}
	if cfg.RunTimeout <= 0 {
		cfg.RunTimeout = 10 * time.Second
	}
	cfg.GoBin = findBinary(cfg.GoBin, "go", `D:\runenv\go\bin\go.exe`)
	cfg.NodeBin = findBinary(cfg.NodeBin, "node", "")
	return &Judge{cfg: cfg, slots: make(chan struct{}, cfg.Concurrency)}
}

func findBinary(explicit, name, fallback string) string {
	if explicit != "" {
		return explicit
	}
	if path, err := exec.LookPath(name); err == nil {
		return path
	}
	if fallback != "" {
		return fallback
	}
	return name
}

// Run judges one submission. The error means the judge itself could not work;
// a failing submission is a Result with Passed false.
func (j *Judge) Run(ctx context.Context, req Request) (Result, error) {
	select {
	case j.slots <- struct{}{}:
		defer func() { <-j.slots }()
	case <-ctx.Done():
		return Result{}, ctx.Err()
	}
	start := time.Now()
	var res Result
	var err error
	switch req.Kind {
	case "go", "file":
		res, err = j.runGo(ctx, req)
	case "js":
		res, err = j.runJS(ctx, req)
	case "sql":
		res, err = j.runSQL(ctx, req)
	default:
		err = fmt.Errorf("unknown exercise kind %q", req.Kind)
	}
	if err != nil {
		return Result{}, err
	}
	if res.Tests == nil {
		res.Tests = []TestResult{}
	}
	res.Passed = res.CompileError == nil && !res.TimedOut && len(res.Tests) > 0 && res.Passed
	for _, t := range res.Tests {
		res.Passed = res.Passed && t.Passed
	}
	res.DurationMs = time.Since(start).Milliseconds()
	return res, nil
}

// workDir creates the temp folder with the given files.
func workDir(files map[string]string) (string, func(), error) {
	dir, err := os.MkdirTemp("", "santap-")
	if err != nil {
		return "", nil, err
	}
	cleanup := func() {
		// Windows giữ file exe thêm một chút sau khi process chết.
		for range 20 {
			if os.RemoveAll(dir) == nil {
				return
			}
			time.Sleep(50 * time.Millisecond)
		}
	}
	for name, body := range files {
		if name != filepath.Base(name) {
			cleanup()
			return "", nil, errors.New("file name must not contain a folder: " + name)
		}
		if err := os.WriteFile(filepath.Join(dir, name), []byte(body), 0o600); err != nil {
			cleanup()
			return "", nil, err
		}
	}
	return dir, cleanup, nil
}

type execution struct {
	output   string
	exitOK   bool
	timedOut bool
}

// execute runs one command with a hard time limit and capped output.
func execute(ctx context.Context, timeout time.Duration, dir string, env []string, bin string, args ...string) (execution, error) {
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, bin, args...)
	cmd.Dir, cmd.Env = dir, env
	out := &cappedBuffer{limit: outputLimit}
	cmd.Stdout, cmd.Stderr = out, out
	prepareTree(cmd)
	cmd.Cancel = func() error { return killTree(cmd) }
	cmd.WaitDelay = 2 * time.Second
	err := cmd.Run()
	res := execution{output: out.String(), exitOK: err == nil, timedOut: errors.Is(ctx.Err(), context.DeadlineExceeded)}
	var exit *exec.ExitError
	if err != nil && !res.timedOut && !errors.As(err, &exit) && !errors.Is(err, exec.ErrWaitDelay) {
		return res, fmt.Errorf("cannot run %s: %w", filepath.Base(bin), err)
	}
	if errors.Is(ctx.Err(), context.Canceled) {
		return res, ctx.Err()
	}
	return res, nil
}

const outputLimit = 64 << 10

// cappedBuffer keeps the head and the tail: the tail holds the test summary.
type cappedBuffer struct {
	limit      int
	head, tail []byte
	cut        bool
}

func (b *cappedBuffer) Write(p []byte) (int, error) {
	n := len(p)
	headMax := b.limit * 3 / 4
	if room := headMax - len(b.head); room > 0 {
		k := min(room, len(p))
		b.head, p = append(b.head, p[:k]...), p[k:]
	}
	b.tail = append(b.tail, p...)
	if extra := len(b.tail) - (b.limit - headMax); extra > 0 {
		b.tail, b.cut = append(b.tail[:0], b.tail[extra:]...), true
	}
	return n, nil
}

func (b *cappedBuffer) String() string {
	s := string(b.head)
	if b.cut {
		s += "\n... (output đã bị cắt bớt) ...\n"
	}
	return strings.ToValidUTF8(strings.ReplaceAll(s+string(b.tail), "\r\n", "\n"), "?")
}

// stripDir removes the temp folder from compiler and runtime messages.
func stripDir(s, dir string) string {
	long, err := filepath.EvalSymlinks(dir)
	if err != nil {
		long = dir
	}
	for _, d := range []string{long, dir} {
		for _, form := range []string{d + string(filepath.Separator), filepath.ToSlash(d) + "/", d, filepath.ToSlash(d)} {
			s = strings.ReplaceAll(s, form, "")
		}
	}
	return s
}
