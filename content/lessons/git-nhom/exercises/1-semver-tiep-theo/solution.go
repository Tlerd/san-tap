package exercise

import (
	"fmt"
	"strconv"
	"strings"
)

// Next trả số phiên bản sau các commit trong messages.
func Next(current string, messages []string) (string, error) {
	parts := strings.Split(current, ".")
	if len(parts) != 3 {
		return "", fmt.Errorf("phiên bản %q phải có ba số", current)
	}
	var n [3]int
	for i, p := range parts {
		v, err := strconv.Atoi(p)
		if err != nil || v < 0 {
			return "", fmt.Errorf("phiên bản %q: %q không phải số", current, p)
		}
		n[i] = v
	}
	level := 0
	for _, m := range messages {
		lines := strings.Split(m, "\n")
		for _, l := range lines[1:] {
			if strings.HasPrefix(l, "BREAKING CHANGE: ") || strings.HasPrefix(l, "BREAKING-CHANGE: ") {
				level = 3
			}
		}
		head, _, found := strings.Cut(lines[0], ": ")
		if !found {
			continue
		}
		if strings.HasSuffix(head, "!") {
			level = 3
		}
		kind, _, _ := strings.Cut(strings.TrimSuffix(head, "!"), "(")
		switch kind {
		case "feat":
			level = max(level, 2)
		case "fix":
			level = max(level, 1)
		}
	}
	switch level {
	case 3:
		n = [3]int{n[0] + 1, 0, 0}
	case 2:
		n = [3]int{n[0], n[1] + 1, 0}
	case 1:
		n[2]++
	}
	return fmt.Sprintf("%d.%d.%d", n[0], n[1], n[2]), nil
}
