package exercise

import (
	"slices"
	"strings"
)

type Change struct {
	Path    string
	Added   []string
	Removed []string
}

// Check trả các cảnh báo cho một thay đổi.
func Check(changes []Change, allowed []string, maxLines int) []string {
	out := []string{}
	total := 0
	for _, c := range changes {
		total += len(c.Added) + len(c.Removed)
		ok := false
		for _, a := range allowed {
			ok = ok || c.Path == a || (strings.HasSuffix(a, "/") && strings.HasPrefix(c.Path, a))
		}
		if !ok {
			out = append(out, "scope "+c.Path)
		}
		isTest := strings.HasSuffix(c.Path, "_test.go")
		weak := isTest && len(c.Removed) > 0
		secret := false
		for _, line := range c.Added {
			low := strings.ToLower(line)
			weak = weak || (isTest && strings.Contains(line, "t.Skip"))
			secret = secret || strings.Contains(low, "password=") || strings.Contains(low, "token=") || strings.Contains(low, "private key")
		}
		if weak {
			out = append(out, "test "+c.Path)
		}
		if secret {
			out = append(out, "secret "+c.Path)
		}
	}
	if total > maxLines {
		out = append(out, "size")
	}
	slices.Sort(out)
	return out
}
