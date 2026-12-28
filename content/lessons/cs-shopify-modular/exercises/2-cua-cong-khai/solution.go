package exercise

import "strings"

type Import struct {
	From, To string
}

func private(imp Import) bool {
	from, _, _ := strings.Cut(imp.From, "/")
	to, rest, _ := strings.Cut(imp.To, "/")
	return from != to && rest != "" && rest != "public" && !strings.HasPrefix(rest, "public/")
}

// Ratchet trả về vi phạm mới và dòng nợ không còn đúng.
func Ratchet(todo, imports []Import) (fresh, stale []Import) {
	known := map[Import]bool{}
	for _, imp := range todo {
		known[imp] = true
	}
	current := map[Import]bool{}
	for _, imp := range imports {
		if !private(imp) {
			continue
		}
		current[imp] = true
		if !known[imp] {
			fresh = append(fresh, imp)
		}
	}
	for _, imp := range todo {
		if !current[imp] {
			stale = append(stale, imp)
		}
	}
	return fresh, stale
}
