package exercise

import "time"

type Event struct {
	At     string // RFC 3339
	Source string
	Kind   string
}

type Entry struct {
	At     time.Time
	Source string
	Kind   string
}

func Build(events []Event) ([]Entry, error) {
	var tl []Entry
	for _, e := range events {
		at, _ := time.Parse(time.RFC3339, e.At)
		tl = append(tl, Entry{At: at, Source: e.Source, Kind: e.Kind})
	}
	return tl, nil
}

func Since(tl []Entry, from, to string) (time.Duration, error) {
	var start, end time.Time
	for _, e := range tl {
		if e.Kind == from {
			start = e.At
		}
		if e.Kind == to {
			end = e.At
		}
	}
	return end.Sub(start), nil
}
