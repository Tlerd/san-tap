package exercise

import (
	"fmt"
	"slices"
	"strings"
)

type Resource struct {
	Attrs          map[string]string
	ForceNew       []string // thuộc tính không sửa tại chỗ được
	PreventDestroy bool
}

type Change struct {
	Addr, Action string // Action: create, update, replace, delete
}

func Plan(desired map[string]Resource, state []string, real map[string]map[string]string) ([]Change, error) {
	managed := map[string]bool{}
	for _, addr := range state {
		managed[addr] = true
	}
	var out []Change
	for addr, r := range desired {
		now, exists := real[addr]
		if !managed[addr] || !exists {
			out = append(out, Change{addr, "create"})
			continue
		}
		action := ""
		for k, want := range r.Attrs {
			if now[k] == want {
				continue
			}
			if slices.Contains(r.ForceNew, k) {
				action = "replace"
				break
			}
			action = "update"
		}
		if action == "replace" && r.PreventDestroy {
			return nil, fmt.Errorf("%s có prevent_destroy nhưng kế hoạch cần xóa nó", addr)
		}
		if action != "" {
			out = append(out, Change{addr, action})
		}
	}
	for addr := range managed {
		if _, wanted := desired[addr]; wanted {
			continue
		}
		if _, exists := real[addr]; exists {
			out = append(out, Change{addr, "delete"})
		}
	}
	slices.SortFunc(out, func(a, b Change) int { return strings.Compare(a.Addr, b.Addr) })
	return out, nil
}
