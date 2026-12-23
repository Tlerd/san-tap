package exercise

import "strings"

type Court struct {
	Name   string
	Rating float64
	Active bool
}

type CourtIndex interface {
	ByName(q string) ([]Court, error)
}

func SearchCourts(idx CourtIndex, q string) ([]Court, error) {
	return idx.ByName(q)
}

func BotReply(idx CourtIndex, q string) string {
	courts, _ := idx.ByName(q)
	names := []string{}
	for _, c := range courts {
		names = append(names, c.Name)
	}
	return strings.Join(names, ", ")
}
