package exercise

import (
	"slices"
	"strings"
)

type Import struct {
	From, To string
}

func module(path string) string {
	name, _, _ := strings.Cut(path, "/")
	return name
}

// Check trả về các import đi tới module chưa được khai báo.
func Check(deps map[string][]string, imports []Import) []Import {
	var bad []Import
	for _, imp := range imports {
		from, to := module(imp.From), module(imp.To)
		if from != to && !slices.Contains(deps[from], to) {
			bad = append(bad, imp)
		}
	}
	return bad
}
