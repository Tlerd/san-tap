//go:build !windows

package judge

import (
	"os/exec"
	"syscall"
)

func prepareTree(cmd *exec.Cmd) { cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true} }

// killTree also kills the processes the learner code (or node) started.
func killTree(cmd *exec.Cmd) error { return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL) }
