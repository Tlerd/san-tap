package judge

import (
	"context"
	"errors"
	"os"
	"regexp"
	"strings"
)

func (j *Judge) runJS(ctx context.Context, req Request) (Result, error) {
	dir, cleanup, err := workDir(map[string]string{req.File: req.Code, "check.test.mjs": req.Check})
	if err != nil {
		return Result{}, err
	}
	defer cleanup()
	env := append(os.Environ(), "NODE_OPTIONS=", "NO_COLOR=1", "FORCE_COLOR=0")

	syntax, err := execute(ctx, j.cfg.RunTimeout, dir, env, j.cfg.NodeBin, "--check", req.File)
	if err != nil {
		return Result{}, errors.Join(errors.New("Node.js is required for js exercises"), err)
	}
	if !syntax.exitOK {
		msg := cleanNodeError(stripDir(syntax.output, dir))
		return Result{CompileError: &msg, Output: msg, TimedOut: syntax.timedOut}, nil
	}
	// isolation=none: không có process con nào sống sót sau khi bị kill.
	run, err := execute(ctx, j.cfg.RunTimeout, dir, env, j.cfg.NodeBin,
		"--test", "--test-reporter=tap", "--test-isolation=none", "check.test.mjs")
	if err != nil {
		return Result{}, err
	}
	out := stripDir(stripFileURL(run.output), dir)
	res := Result{Passed: run.exitOK, Tests: parseTAP(out), Output: out, TimedOut: run.timedOut}
	if run.timedOut {
		res.Tests = append(res.Tests, TestResult{Name: "chạy chương trình",
			Message: "Chạy quá " + j.cfg.RunTimeout.String() + " nên đã bị dừng. Có vòng lặp vô hạn?"})
	} else if !run.exitOK && allPassed(res.Tests) {
		res.Tests = append(res.Tests, TestResult{Name: "chạy chương trình", Message: cleanNodeError(out)})
	}
	return res, nil
}

func allPassed(tests []TestResult) bool {
	for _, t := range tests {
		if !t.Passed {
			return false
		}
	}
	return true
}

var fileURL = regexp.MustCompile(`file:///[^\s'"]*santap-\d+/`)

func stripFileURL(s string) string { return fileURL.ReplaceAllString(s, "") }

func cleanNodeError(out string) string {
	var keep []string
	for _, line := range strings.Split(out, "\n") {
		t := strings.TrimSpace(line)
		if strings.HasPrefix(t, "at ") || strings.HasPrefix(t, "Node.js v") {
			continue
		}
		keep = append(keep, line)
	}
	return strings.TrimSpace(strings.Join(keep, "\n"))
}

var tapLine = regexp.MustCompile(`^( *)(not ok|ok) \d+ - (.*?)( # (?:SKIP|TODO).*)?$`)

// parseTAP keeps the leaf tests of the TAP report of node --test.
func parseTAP(out string) []TestResult {
	lines := strings.Split(out, "\n")
	var results []TestResult
	deepest := map[int]bool{} // indent levels that already reported a test
	for i := 0; i < len(lines); i++ {
		m := tapLine.FindStringSubmatch(lines[i])
		if m == nil {
			continue
		}
		indent := len(m[1])
		parent := false
		for level := range deepest {
			if level > indent {
				parent = true
				delete(deepest, level)
			}
		}
		deepest[indent] = true
		passed := m[2] == "ok"
		message := ""
		if i+1 < len(lines) && strings.TrimSpace(lines[i+1]) == "---" {
			message, i = tapError(lines, i+2)
		}
		// Cha chỉ được tính khi nó tự hỏng, không phải vì con.
		if parent && (passed || strings.Contains(message, "subtest") || hasFailure(results)) {
			continue
		}
		name := strings.NewReplacer(`\#`, "#", `\\`, `\`).Replace(m[3])
		if passed {
			message = ""
		}
		results = append(results, TestResult{Name: name, Passed: passed, Message: message})
	}
	return results
}

func hasFailure(r []TestResult) bool { return !allPassed(r) }

// tapError reads the "error:" value of the YAML block that starts at line i
// and returns the index of the closing "..." line.
func tapError(lines []string, i int) (string, int) {
	message := ""
	for ; i < len(lines) && strings.TrimSpace(lines[i]) != "..."; i++ {
		key, value, _ := strings.Cut(strings.TrimSpace(lines[i]), ":")
		if key != "error" || message != "" {
			continue
		}
		value = strings.TrimSpace(value)
		if strings.HasPrefix(value, "|") || strings.HasPrefix(value, ">") {
			indent := len(lines[i]) - len(strings.TrimLeft(lines[i], " "))
			var block []string
			for i+1 < len(lines) {
				next := lines[i+1]
				if t := strings.TrimSpace(next); t != "" && len(next)-len(strings.TrimLeft(next, " ")) <= indent {
					break
				}
				block = append(block, strings.TrimSpace(next))
				i++
			}
			message = strings.TrimSpace(strings.Join(block, "\n"))
			continue
		}
		message = strings.Trim(value, `'"`)
	}
	return message, i
}
