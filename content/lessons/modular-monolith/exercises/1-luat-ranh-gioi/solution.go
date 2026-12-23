package exercise

import (
	"maps"
	"slices"
	"strings"
)

func module(path string) string {
	m, _, _ := strings.Cut(path, "/")
	return m
}

// Check trả danh sách vi phạm ranh giới, đã sắp xếp.
func Check(imports map[string][]string) []string {
	out := []string{}
	deps := map[string]map[string]bool{}
	for from, tos := range imports {
		fm := module(from)
		for _, to := range tos {
			tm := module(to)
			if fm == tm {
				continue
			}
			if fm == "shared" {
				out = append(out, "shared "+from+" "+to)
				continue
			}
			if tm == "shared" {
				continue
			}
			if to != tm+"/api" {
				out = append(out, "deep "+from+" "+to)
			}
			if deps[fm] == nil {
				deps[fm] = map[string]bool{}
			}
			deps[fm][tm] = true
		}
	}

	reaches := func(a, b string) bool {
		seen := map[string]bool{}
		queue := []string{a}
		for len(queue) > 0 {
			cur := queue[0]
			queue = queue[1:]
			for n := range deps[cur] {
				if n == b {
					return true
				}
				if !seen[n] {
					seen[n] = true
					queue = append(queue, n)
				}
			}
		}
		return false
	}

	mods := slices.Sorted(maps.Keys(deps))
	done := map[string]bool{}
	for i, a := range mods {
		if done[a] {
			continue
		}
		group := []string{a}
		for _, b := range mods[i+1:] {
			if reaches(a, b) && reaches(b, a) {
				group = append(group, b)
				done[b] = true
			}
		}
		if len(group) > 1 {
			out = append(out, "cycle "+strings.Join(group, " "))
		}
	}
	slices.Sort(out)
	return out
}
