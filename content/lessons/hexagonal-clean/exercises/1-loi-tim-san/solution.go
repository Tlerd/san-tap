package exercise

import (
	"cmp"
	"slices"
	"strings"
)

type Court struct {
	Name   string
	Rating float64
	Active bool
}

type CourtIndex interface {
	ByName(q string) ([]Court, error)
}

func SearchCourts(idx CourtIndex, q string) ([]Court, error) {
	all, err := idx.ByName(q)
	if err != nil {
		return nil, err
	}
	var out []Court
	for _, c := range all {
		if c.Active {
			out = append(out, c)
		}
	}
	slices.SortFunc(out, func(a, b Court) int {
		return cmp.Or(cmp.Compare(b.Rating, a.Rating), cmp.Compare(a.Name, b.Name))
	})
	if len(out) > 3 {
		out = out[:3]
	}
	return out, nil
}

func BotReply(idx CourtIndex, q string) string {
	courts, err := SearchCourts(idx, q)
	if err != nil {
		return "Hệ thống đang bận"
	}
	if len(courts) == 0 {
		return "Không có sân phù hợp"
	}
	names := []string{}
	for _, c := range courts {
		names = append(names, c.Name)
	}
	return strings.Join(names, ", ")
}
