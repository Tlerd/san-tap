package judge

import (
	"os/exec"
	"strconv"
)

func prepareTree(*exec.Cmd) {}

// killTree also kills the processes the learner code (or node) started.
func killTree(cmd *exec.Cmd) error {
	_ = exec.Command("taskkill", "/T", "/F", "/PID", strconv.Itoa(cmd.Process.Pid)).Run()
	return cmd.Process.Kill()
}
