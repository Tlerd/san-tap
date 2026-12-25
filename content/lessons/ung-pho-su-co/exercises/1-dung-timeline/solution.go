package exercise

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"
)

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
	seen := map[Entry]bool{}
	for _, e := range events {
		at, err := time.Parse(time.RFC3339, e.At)
		if err != nil {
			return nil, fmt.Errorf("giờ của %s/%s: %w", e.Source, e.Kind, err)
		}
		entry := Entry{At: at.UTC(), Source: e.Source, Kind: e.Kind}
		if !seen[entry] {
			seen[entry] = true
			tl = append(tl, entry)
		}
	}
	slices.SortStableFunc(tl, func(a, b Entry) int {
		if c := a.At.Compare(b.At); c != 0 {
			return c
		}
		return strings.Compare(a.Source, b.Source)
	})
	return tl, nil
}

func Since(tl []Entry, from, to string) (time.Duration, error) {
	var start, end time.Time
	for _, e := range tl {
		if e.Kind == from && start.IsZero() {
			start = e.At
		}
		if e.Kind == to && end.IsZero() {
			end = e.At
		}
	}
	if start.IsZero() || end.IsZero() || end.Before(start) {
		return 0, errors.New("thiếu mốc hoặc sai thứ tự: " + from + " -> " + to)
	}
	return end.Sub(start), nil
}
