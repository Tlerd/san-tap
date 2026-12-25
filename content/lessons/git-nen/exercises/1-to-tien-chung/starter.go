package exercise

import "slices"

// Ancestors trả tập tổ tiên của start, gồm cả start.
func Ancestors(parents map[string][]string, start string) map[string]bool {
	seen := map[string]bool{}
	todo := []string{start}
	for len(todo) > 0 {
		id := todo[len(todo)-1]
		todo = todo[:len(todo)-1]
		if seen[id] {
			continue
		}
		seen[id] = true
		todo = append(todo, parents[id]...)
	}
	return seen
}

// MergeBases trả mọi tổ tiên chung tốt nhất của a và b.
func MergeBases(parents map[string][]string, a, b string) []string {
	out := []string{}
	// TODO: viết ở đây
	slices.Sort(out)
	return out
}
