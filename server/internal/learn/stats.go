package learn

import (
	"context"
	"time"
)

const (
	dayFormat  = "2006-01-02"
	idleGap    = 5 * time.Minute
	shownDays  = 365
	singleStep = time.Minute
)

// dayCounts groups events by local calendar day.
func dayCounts(events []Event, loc *time.Location) map[string]int {
	counts := map[string]int{}
	for _, e := range events {
		counts[e.At.In(loc).Format(dayFormat)]++
	}
	return counts
}

// streak counts active days in a row. Today may still be empty.
func streak(events []Event, now time.Time) int {
	counts := dayCounts(events, now.Location())
	// Đếm theo trưa để ngày đổi giờ mùa hè không làm nhảy ngày.
	y, m, d := now.Date()
	day := time.Date(y, m, d, 12, 0, 0, 0, now.Location())
	if counts[day.Format(dayFormat)] == 0 {
		day = day.AddDate(0, 0, -1)
	}
	n := 0
	for counts[day.Format(dayFormat)] > 0 {
		n, day = n+1, day.AddDate(0, 0, -1)
	}
	return n
}

// minutesToday estimates study time: the gaps between events count, except long
// pauses, which count as one minute.
func minutesToday(events []Event, now time.Time) int {
	today := now.Format(dayFormat)
	var total time.Duration
	var last time.Time
	for _, e := range events {
		if e.At.In(now.Location()).Format(dayFormat) != today {
			continue
		}
		gap := e.At.Sub(last)
		if last.IsZero() || gap > idleGap {
			gap = singleStep
		}
		total, last = total+gap, e.At
	}
	return int((total + time.Minute/2) / time.Minute)
}

// Stats sums up all the learner did.
func (s *Service) Stats(ctx context.Context) (Stats, error) {
	snap := s.library.Snapshot()
	states, err := s.store.States(ctx)
	if err != nil {
		return Stats{}, err
	}
	events, err := s.store.Activity(ctx)
	if err != nil {
		return Stats{}, err
	}
	due, _, err := s.dueCards(ctx, snap)
	if err != nil {
		return Stats{}, err
	}
	cards, err := s.store.Cards(ctx)
	if err != nil {
		return Stats{}, err
	}
	now := s.now()
	out := Stats{Streak: streak(events, now), Days: []DayCount{}, DueCount: len(due)}
	for _, c := range cards {
		if l, ok := snap.Lesson(c.LessonID); ok && c.Index < len(l.Cards) {
			out.CardsTotal++
		}
	}
	counts := dayCounts(events, now.Location())
	for i := shownDays - 1; i >= 0; i-- {
		date := now.AddDate(0, 0, -i).Format(dayFormat)
		if counts[date] > 0 {
			out.Days = append(out.Days, DayCount{date, counts[date]})
		}
	}
	for _, t := range snap.Tracks {
		for _, entry := range t.Lessons {
			out.LessonsTotal++
			l, ok := snap.Lesson(entry.ID)
			if !ok {
				continue
			}
			p := progressOf(entry, l, stateOf(states, entry.ID))
			out.ExercisesTotal += p.ExercisesTotal
			out.ExercisesPassed += p.ExercisesPassed
			if p.Status == "done" {
				out.LessonsDone++
			}
		}
	}
	return out, nil
}
