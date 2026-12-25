package learn

import (
	"context"

	"santap/internal/content"
)

func ref(snap *content.Snapshot, entry content.LessonEntry, st *LessonState) LessonRef {
	l, ok := snap.Lesson(entry.ID)
	r := LessonRef{
		ID: entry.ID, Title: entry.Title, Minutes: entry.Minutes, Available: ok,
		Scenes: append([]string{}, entry.Scenes...), Sims: append([]string{}, entry.Sims...),
		Progress: progressOf(entry, l, st),
	}
	if ok {
		r.Summary = l.Meta.Summary
	}
	return r
}

// Catalog returns the whole syllabus with the state of the day.
func (s *Service) Catalog(ctx context.Context) (Catalog, error) {
	snap := s.library.Snapshot()
	states, err := s.store.States(ctx)
	if err != nil {
		return Catalog{}, err
	}
	events, err := s.store.Activity(ctx)
	if err != nil {
		return Catalog{}, err
	}
	due, _, err := s.dueCards(ctx, snap)
	if err != nil {
		return Catalog{}, err
	}
	out := Catalog{Tracks: []Track{}, Paths: snap.Paths}
	if out.Paths == nil {
		out.Paths = []content.Path{}
	}
	for _, t := range snap.Tracks {
		track := Track{ID: t.ID, Title: t.Title, Level: t.Level, Summary: t.Summary, Lessons: []LessonRef{}}
		for _, entry := range t.Lessons {
			track.Lessons = append(track.Lessons, ref(snap, entry, stateOf(states, entry.ID)))
		}
		out.Tracks = append(out.Tracks, track)
	}
	now := s.now()
	out.Today = Today{
		ContinueLesson: continueLesson(out.Tracks, events),
		DueCount:       len(due),
		Streak:         streak(events, now),
		MinutesToday:   minutesToday(events, now),
	}
	return out, nil
}

// continueLesson picks the lesson touched last that is not finished, else the
// first unfinished one of the syllabus.
func continueLesson(tracks []Track, events []Event) *Continue {
	open := map[string]*Continue{}
	status := map[string]string{}
	var first *Continue
	for _, t := range tracks {
		for _, l := range t.Lessons {
			if !l.Available || l.Progress.Status == "done" {
				continue
			}
			c := &Continue{l.ID, l.Title, t.Title}
			open[l.ID], status[l.ID] = c, l.Progress.Status
			if first == nil {
				first = c
			}
		}
	}
	for i := len(events) - 1; i >= 0; i-- {
		if status[events[i].LessonID] == "learning" {
			return open[events[i].LessonID]
		}
	}
	return first
}

// Lesson returns one lesson without quiz answers and solutions.
func (s *Service) Lesson(ctx context.Context, id string) (Lesson, error) {
	snap, l, err := s.lesson(id)
	if err != nil {
		return Lesson{}, err
	}
	states, err := s.store.States(ctx)
	if err != nil {
		return Lesson{}, err
	}
	st := stateOf(states, id)
	track, entry, _ := snap.Find(id)
	out := Lesson{
		LessonRef: ref(snap, entry, st),
		Track:     TrackRef{track.ID, track.Title, track.Level},
		Goals:     l.Meta.Goals,
		Sources:   append([]content.Source{}, l.Meta.Sources...),
		Stages:    l.Stages,
		Quiz:      []QuizQuestion{},
		Exercises: []Exercise{},
		Note:      st.Note,
	}
	for _, q := range l.Quiz {
		item := QuizQuestion{Kind: q.Kind, Q: q.Q, Unit: q.Unit}
		if q.Kind != "number" {
			item.Options = q.Options
		}
		out.Quiz = append(out.Quiz, item)
	}
	for _, ex := range l.Exercises {
		es := st.Exercises[ex.ID]
		out.Exercises = append(out.Exercises, Exercise{
			ID: ex.ID, Title: ex.Title, Kind: ex.Kind, File: ex.File, Lang: ex.Lang, Level: ex.Level,
			Prompt: ex.Prompt, Hints: ex.Hints, Starter: ex.Starter,
			Draft: es.Draft, Attempts: es.Attempts, Passed: es.Passed, SolutionUnlocked: unlocked(es),
		})
	}
	out.Prev, out.Next = neighbours(snap, id)
	return out, nil
}

// neighbours returns the closest lessons that can be opened.
func neighbours(snap *content.Snapshot, id string) (prev, next *Link) {
	seen := false
	for _, t := range snap.Tracks {
		for _, entry := range t.Lessons {
			if entry.ID == id {
				seen = true
				continue
			}
			if _, ok := snap.Lesson(entry.ID); !ok {
				continue
			}
			if seen {
				return prev, &Link{entry.ID, entry.Title}
			}
			prev = &Link{entry.ID, entry.Title}
		}
	}
	return prev, nil
}
