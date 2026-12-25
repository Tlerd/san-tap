package exercise

import "errors"

// Order trả các bước theo thứ tự thỏa phụ thuộc.
func Order(needs map[string][]string) ([]string, error) {
	all := map[string]bool{}
	for name, deps := range needs {
		all[name] = true
		for _, d := range deps {
			all[d] = true
		}
	}
	done := map[string]bool{}
	out := []string{}
	for len(out) < len(all) {
		best := ""
		for name := range all {
			if done[name] {
				continue
			}
			ready := true
			for _, d := range needs[name] {
				ready = ready && done[d]
			}
			if ready && (best == "" || name < best) {
				best = name
			}
		}
		if best == "" {
			return nil, errors.New("có vòng phụ thuộc")
		}
		done[best] = true
		out = append(out, best)
	}
	return out, nil
}
