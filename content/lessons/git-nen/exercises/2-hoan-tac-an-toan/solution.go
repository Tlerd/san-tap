package exercise

import "strconv"

type Commit struct {
	ID     string
	Pushed bool
}

// Plan đề xuất lệnh để bỏ n commit cuối.
func Plan(history []Commit, n int, dirty bool) []string {
	if n < 1 || n > len(history) {
		return nil
	}
	last := history[len(history)-n:]
	pushed := false
	for _, c := range last {
		pushed = pushed || c.Pushed
	}
	if !pushed {
		return []string{"git reset --soft HEAD~" + strconv.Itoa(n)}
	}
	cmds := []string{}
	if dirty {
		cmds = append(cmds, "git stash push -u")
	}
	for i := len(last) - 1; i >= 0; i-- {
		cmds = append(cmds, "git revert --no-edit "+last[i].ID)
	}
	if dirty {
		cmds = append(cmds, "git stash pop")
	}
	return cmds
}
