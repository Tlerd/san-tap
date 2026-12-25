package exercise

import (
	"slices"
	"time"
)

type Backup struct {
	ID       string
	At       time.Time
	Verified bool
}

func ToDelete(backups []Backup, now time.Time) []string {
	const day = 24 * time.Hour
	sorted := slices.Clone(backups)
	slices.SortFunc(sorted, func(a, b Backup) int { return b.At.Compare(a.At) })

	keep := ""
	for _, b := range sorted {
		if b.Verified {
			keep = b.ID
			break
		}
	}

	seen := map[[2]int]bool{}
	var out []string
	for _, b := range sorted {
		age := now.Sub(b.At)
		if age < 7*day {
			continue
		}
		year, week := b.At.ISOWeek()
		key := [2]int{year, week}
		newestOfWeek := !seen[key]
		seen[key] = true
		if b.ID == keep || (age < 35*day && newestOfWeek) {
			continue
		}
		out = append(out, b.ID)
	}
	slices.Reverse(out)
	return out
}
