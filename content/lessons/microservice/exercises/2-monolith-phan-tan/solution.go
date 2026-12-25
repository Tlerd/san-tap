package exercise

import (
	"maps"
	"slices"
)

type Service struct {
	Name          string
	Reads, Writes []string // tên bảng
	Calls         []string // service được gọi đồng bộ
}

func Smells(services []Service, releases [][]string, limit float64) []string {
	users := map[string]map[string]bool{}
	written := map[string]bool{}
	calls := map[string][]string{}
	var names []string
	for _, s := range services {
		names = append(names, s.Name)
		calls[s.Name] = s.Calls
		for _, t := range slices.Concat(s.Reads, s.Writes) {
			if users[t] == nil {
				users[t] = map[string]bool{}
			}
			users[t][s.Name] = true
		}
		for _, t := range s.Writes {
			written[t] = true
		}
	}
	slices.Sort(names)

	var out []string
	for _, t := range slices.Sorted(maps.Keys(users)) {
		if len(users[t]) > 1 && written[t] {
			out = append(out, "shared-table:"+t)
		}
	}
	for _, n := range names {
		seen := map[string]bool{}
		stack := slices.Clone(calls[n])
		for len(stack) > 0 {
			x := stack[len(stack)-1]
			stack = stack[:len(stack)-1]
			if x == n {
				out = append(out, "cycle:"+n)
				break
			}
			if !seen[x] {
				seen[x] = true
				stack = append(stack, calls[x]...)
			}
		}
	}
	for i, a := range names {
		for _, b := range names[i+1:] {
			var na, nb, both int
			for _, r := range releases {
				hasA, hasB := slices.Contains(r, a), slices.Contains(r, b)
				if hasA {
					na++
				}
				if hasB {
					nb++
				}
				if hasA && hasB {
					both++
				}
			}
			if m := min(na, nb); m > 0 && float64(both)/float64(m) > limit {
				out = append(out, "lockstep:"+a+"+"+b)
			}
		}
	}
	return out
}
