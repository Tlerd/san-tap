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
	inA := Ancestors(parents, a)
	common := map[string]bool{}
	for id := range Ancestors(parents, b) {
		if inA[id] {
			common[id] = true
		}
	}
	older := map[string]bool{}
	for y := range common {
		for x := range Ancestors(parents, y) {
			if x != y {
				older[x] = true
			}
		}
	}
	for x := range common {
		if !older[x] {
			out = append(out, x)
		}
	}
	slices.Sort(out)
	return out
}
