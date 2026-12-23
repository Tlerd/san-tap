// Package srs schedules review cards with a small SM-2 variant.
// It is pure: the clock is always an argument.
package srs

import (
	"math"
	"slices"
	"time"
)

type Grade int

const (
	Again Grade = iota + 1 // quên
	Hard                   // khó
	Good                   // nhớ
	Easy                   // dễ
)

func (g Grade) Valid() bool { return g >= Again && g <= Easy }

// State is the schedule of one card.
type State struct {
	Reps         int // successful reviews in a row
	Lapses       int
	Ease         float64 // 0 means a new card
	IntervalDays float64
	DueAt        time.Time
}

const (
	startEase = 2.5
	minEase   = 1.3
	maxDays   = 365
	relearn   = 10 * time.Minute
	day       = 24 * time.Hour
)

// New is a card that is due at once.
func New(now time.Time) State { return State{Ease: startEase, DueAt: now} }

// Review returns the schedule after one answer.
func Review(s State, g Grade, now time.Time) State {
	if s.Ease == 0 {
		s.Ease = startEase
	}
	var days float64
	switch g {
	case Again:
		s.Reps, s.Lapses, s.Ease = 0, s.Lapses+1, s.Ease-0.2
		days = float64(relearn) / float64(day)
	case Hard:
		s.Ease -= 0.15
		days = 1
		if s.Reps > 0 {
			days = math.Max(s.IntervalDays*1.2, 1)
		}
		s.Reps++
	case Good:
		switch s.Reps {
		case 0:
			days = 1
		case 1:
			days = 3
		default:
			days = math.Max(s.IntervalDays*s.Ease, 1)
		}
		s.Reps++
	case Easy:
		days = 4
		if s.Reps > 0 {
			days = math.Max(s.IntervalDays*s.Ease*1.3, 4)
		}
		s.Ease += 0.15
		s.Reps++
	}
	s.Ease = math.Max(s.Ease, minEase)
	if g != Again {
		days = math.Min(math.Round(days), maxDays)
	}
	s.IntervalDays = days
	s.DueAt = now.Add(time.Duration(days * float64(day)))
	return s
}

// Item is a due card as the queue sees it.
type Item struct {
	Key   string
	Group string // cards of one group should not follow each other
	DueAt time.Time
}

// Queue orders due items by age, mixes the groups and keeps at most limit.
func Queue(items []Item, limit int) []Item {
	rest := slices.Clone(items)
	slices.SortStableFunc(rest, func(a, b Item) int { return a.DueAt.Compare(b.DueAt) })
	left := map[string]int{}
	for _, it := range rest {
		left[it.Group]++
	}
	var out []Item
	last := ""
	for len(rest) > 0 && len(out) < limit {
		pick := -1
		for i, it := range rest {
			if len(out) > 0 && it.Group == last {
				continue
			}
			if pick < 0 {
				pick = i // the oldest one
			}
			// A group holding more than half of the rest must go now,
			// or two of its cards will end up side by side.
			if left[it.Group]*2 > len(rest) {
				pick = i
				break
			}
		}
		if pick < 0 {
			pick = 0 // only one group is left
		}
		it := rest[pick]
		rest = slices.Delete(rest, pick, pick+1)
		left[it.Group]--
		last = it.Group
		out = append(out, it)
	}
	return out
}
