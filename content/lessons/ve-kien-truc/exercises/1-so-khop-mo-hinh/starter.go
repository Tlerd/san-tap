package exercise

import "slices"

type Rel struct{ From, To, Label string }

type Call struct{ From, To string }

func Drift(parent map[string]string, declared []Rel, seen []Call) []string {
	var out []string
	for _, c := range seen {
		from, to := parent[c.From], parent[c.To]
		found := false
		for _, d := range declared {
			if d.From == from && d.To == to {
				found = true
			}
		}
		if !found {
			out = append(out, "undeclared:"+from+">"+to)
		}
	}
	slices.Sort(out)
	return out
}
