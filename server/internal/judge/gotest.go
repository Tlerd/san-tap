package judge

import (
	"context"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"time"
)

func (j *Judge) runGo(ctx context.Context, req Request) (Result, error) {
	dir, cleanup, err := workDir(map[string]string{
		req.File:        req.Code,
		"check_test.go": req.Check,
		"go.mod":        "module exercise\n\ngo 1.27\n",
	})
	if err != nil {
		return Result{}, err
	}
	defer cleanup()

	env := append(os.Environ(), "GOTOOLCHAIN=local", "GOPROXY=off", "GOFLAGS=-mod=mod", "CGO_ENABLED=0", "GOWORK=off")
	binary := filepath.Join(dir, "exercise.test")
	if runtime.GOOS == "windows" {
		binary += ".exe"
	}
	build, err := execute(ctx, j.cfg.BuildTimeout, dir, env, j.cfg.GoBin, "test", "-c", "-o", binary, ".")
	if err != nil {
		return Result{}, err
	}
	if !build.exitOK {
		msg := cleanCompileOutput(stripDir(build.output, dir))
		if build.timedOut {
			msg = "Biên dịch quá lâu nên đã bị dừng."
		}
		return Result{CompileError: &msg, Output: msg, TimedOut: build.timedOut}, nil
	}

	// -test.timeout ngắn hơn hạn kill để Go kịp in tên test đang treo.
	soft := j.cfg.RunTimeout * 8 / 10
	run, err := execute(ctx, j.cfg.RunTimeout, dir, env, binary, "-test.v", "-test.timeout="+soft.String())
	if err != nil {
		return Result{}, err
	}
	out := stripDir(run.output, dir)
	timedOut := run.timedOut || strings.Contains(out, "panic: test timed out after")
	return Result{
		Passed:   run.exitOK,
		Tests:    parseGoTest(out, timedOut, j.cfg.RunTimeout),
		Output:   out,
		TimedOut: timedOut,
	}, nil
}

func cleanCompileOutput(out string) string {
	var keep []string
	for _, line := range strings.Split(out, "\n") {
		if strings.HasPrefix(line, "# ") {
			continue
		}
		line = strings.TrimPrefix(strings.TrimPrefix(line, `.\`), "./")
		keep = append(keep, line)
	}
	return strings.TrimSpace(strings.Join(keep, "\n"))
}

var (
	goHeader = regexp.MustCompile(`^=== (RUN|CONT|NAME|PAUSE)\s+(.*)$`)
	goResult = regexp.MustCompile(`^\s*--- (PASS|FAIL|SKIP): (.*) \([0-9.]+s\)$`)
	goSource = regexp.MustCompile(`^[\w.-]+\.go:\d+: `)
)

type goTest struct {
	status string // empty while no result line was seen
	log    []string
}

// parseGoTest reads the output of a test binary run with -test.v.
func parseGoTest(out string, timedOut bool, limit time.Duration) []TestResult {
	tests := map[string]*goTest{}
	var order []string
	get := func(name string) *goTest {
		if tests[name] == nil {
			tests[name] = &goTest{}
			order = append(order, name)
		}
		return tests[name]
	}
	current, panicLine := "", ""
	for _, line := range strings.Split(out, "\n") {
		if m := goHeader.FindStringSubmatch(line); m != nil {
			current = strings.TrimSpace(m[2])
			get(current)
			continue
		}
		if m := goResult.FindStringSubmatch(line); m != nil {
			current = m[2]
			get(current).status = m[1]
			continue
		}
		switch {
		case strings.HasPrefix(line, "panic: ") || strings.HasPrefix(line, "fatal error: "):
			if panicLine == "" {
				panicLine, _, _ = strings.Cut(line, " [recovered")
			}
			current = ""
		case current != "" && strings.HasPrefix(line, "    "):
			t := get(current)
			t.log = append(t.log, goSource.ReplaceAllString(strings.TrimLeft(line, " \t"), ""))
		}
	}

	hasChild := func(name string, failedOnly bool) bool {
		for other, t := range tests {
			if strings.HasPrefix(other, name+"/") && (!failedOnly || t.status == "FAIL" || t.status == "") {
				return true
			}
		}
		return false
	}
	var results []TestResult
	failed := false
	for _, name := range order {
		t := tests[name]
		ok := t.status == "PASS" || t.status == "SKIP"
		parent := hasChild(name, false)
		// A parent counts only when it fails on its own, not because of a child.
		if parent && (ok || hasChild(name, true) || len(t.log) == 0) {
			continue
		}
		r := TestResult{Name: readableName(name), Passed: ok}
		if !ok {
			failed = true
			msg := t.log
			switch {
			case timedOut && t.status == "":
				msg = append(msg, "Chạy quá "+limit.String()+" nên đã bị dừng. Có vòng lặp vô hạn hoặc bị kẹt khóa?")
			case panicLine != "" && !timedOut:
				msg = append(msg, "Chương trình bị panic: "+panicLine)
			}
			r.Message = strings.TrimSpace(strings.Join(msg, "\n"))
		}
		results = append(results, r)
	}
	if !failed && panicLine != "" {
		msg := "Chương trình bị panic: " + panicLine
		if timedOut {
			msg = "Chạy quá " + limit.String() + " nên đã bị dừng."
		}
		results = append(results, TestResult{Name: "chạy chương trình", Message: msg})
	}
	return results
}

// readableName drops the function name and turns "_" back into spaces.
func readableName(name string) string {
	if _, sub, ok := strings.Cut(name, "/"); ok {
		return strings.ReplaceAll(sub, "_", " ")
	}
	return name
}
