package exercise

import (
	"maps"
	"slices"
)

type Rel struct{ From, To, Label string }

type Call struct{ From, To string }

func Drift(parent map[string]string, declared []Rel, seen []Call) []string {
	out := map[string]bool{}
	drawn := map[string]bool{}
	for _, d := range declared {
		drawn[d.From+">"+d.To] = true
		if d.Label == "" || d.Label == "dùng" {
			out["unlabeled:"+d.From+">"+d.To] = true
		}
	}
	used := map[string]bool{}
	for _, c := range seen {
		from, okFrom := parent[c.From]
		to, okTo := parent[c.To]
		if !okFrom {
			out["unmapped:"+c.From] = true
		}
		if !okTo {
			out["unmapped:"+c.To] = true
		}
		if !okFrom || !okTo || from == to {
			continue
		}
		key := from + ">" + to
		used[key] = true
		if !drawn[key] {
			out["undeclared:"+key] = true
		}
	}
	for key := range drawn {
		if !used[key] {
			out["stale:"+key] = true
		}
	}
	return slices.Sorted(maps.Keys(out))
}
