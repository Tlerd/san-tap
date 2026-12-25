package exercise

import (
	"slices"
	"time"
)

var vn = time.FixedZone("ICT", 7*3600)

type Event struct {
	ID, Venue    string
	At, Received time.Time
}

func Statement(events []Event, year int, month time.Month, closedAt time.Time) (billed, adjust map[string]int) {
	first := map[string]Event{}
	for _, e := range events {
		if old, ok := first[e.ID]; !ok || e.Received.Before(old.Received) {
			first[e.ID] = e
		}
	}
	billed, adjust = map[string]int{}, map[string]int{}
	for _, e := range first {
		at := e.At.In(vn)
		if at.Year() != year || at.Month() != month {
			continue
		}
		if e.Received.After(closedAt) {
			adjust[e.Venue]++
		} else {
			billed[e.Venue]++
		}
	}
	return billed, adjust
}

func Mismatch(dashboard, invoice map[string]int) []string {
	var out []string
	for v, n := range dashboard {
		if invoice[v] != n {
			out = append(out, v)
		}
	}
	for v, n := range invoice {
		if _, ok := dashboard[v]; !ok && n != 0 {
			out = append(out, v)
		}
	}
	slices.Sort(out)
	return out
}
