package learn

import (
	"context"
	"errors"
	"slices"
	"strconv"
	"strings"
	"time"

	"santap/internal/content"
	"santap/internal/srs"
)

const queueLimit = 40

// dueCards returns the due cards that still exist in the content, and the time
// of the next card after them.
func (s *Service) dueCards(ctx context.Context, snap *content.Snapshot) ([]CardState, *time.Time, error) {
	all, err := s.store.Cards(ctx)
	if err != nil {
		return nil, nil, err
	}
	now := s.now()
	var due []CardState
	var next *time.Time
	for _, c := range all {
		l, ok := snap.Lesson(c.LessonID)
		if !ok || c.Index >= len(l.Cards) {
			continue
		}
		switch {
		case !c.DueAt.After(now):
			due = append(due, c)
		case next == nil || c.DueAt.Before(*next):
			next = &c.DueAt
		}
	}
	return due, next, nil
}

func cardID(lessonID string, index int) string { return lessonID + ":" + strconv.Itoa(index) }

// Review returns the queue of today.
func (s *Service) Review(ctx context.Context) (Review, error) {
	snap := s.library.Snapshot()
	due, next, err := s.dueCards(ctx, snap)
	if err != nil {
		return Review{}, err
	}
	byKey := map[string]CardState{}
	items := make([]srs.Item, len(due))
	for i, c := range due {
		key := cardID(c.LessonID, c.Index)
		byKey[key] = c
		items[i] = srs.Item{Key: key, Group: c.LessonID, DueAt: c.DueAt}
	}
	out := Review{Due: []Card{}, DueCount: len(due), NextDueAt: next}
	for _, item := range srs.Queue(items, queueLimit) {
		c := byKey[item.Key]
		l, _ := snap.Lesson(c.LessonID)
		track, entry, _ := snap.Find(c.LessonID)
		out.Due = append(out.Due, Card{
			ID: item.Key, LessonID: c.LessonID, LessonTitle: entry.Title, TrackTitle: track.Title,
			Front: l.Cards[c.Index].Front, Back: l.Cards[c.Index].Back, Reps: c.Reps,
		})
	}
	return out, nil
}

// Grade reschedules one card.
func (s *Service) Grade(ctx context.Context, id string, grade srs.Grade) (Graded, error) {
	notFound := fail(ErrNotFound, "Không tìm thấy thẻ này. Hãy tải lại trang ôn tập.")
	lessonID, rawIndex, _ := strings.Cut(id, ":")
	index, err := strconv.Atoi(rawIndex)
	l, ok := s.library.Snapshot().Lesson(lessonID)
	if err != nil || !ok || index < 0 || index >= len(l.Cards) {
		return Graded{}, notFound
	}
	if !grade.Valid() {
		return Graded{}, fail(ErrInvalid, "Điểm phải là 1 (quên), 2 (khó), 3 (nhớ) hoặc 4 (dễ).")
	}
	now := s.now()
	state, err := s.store.UpdateCard(ctx, lessonID, index, func(st srs.State) srs.State {
		return srs.Review(st, grade, now)
	})
	if errors.Is(err, ErrNotFound) {
		return Graded{}, notFound
	}
	if err != nil {
		return Graded{}, err
	}
	if err := s.touch(ctx, lessonID, "review"); err != nil {
		return Graded{}, err
	}
	return Graded{state.DueAt, state.IntervalDays}, nil
}

// Notes returns the written notes, newest first.
func (s *Service) Notes(ctx context.Context) ([]Note, error) {
	snap := s.library.Snapshot()
	states, err := s.store.States(ctx)
	if err != nil {
		return nil, err
	}
	notes := []Note{}
	for _, t := range snap.Tracks {
		for _, entry := range t.Lessons {
			if st := stateOf(states, entry.ID); strings.TrimSpace(st.Note) != "" {
				notes = append(notes, Note{entry.ID, entry.Title, st.Note, st.NoteAt})
			}
		}
	}
	slices.SortStableFunc(notes, func(a, b Note) int { return b.UpdatedAt.Compare(a.UpdatedAt) })
	return notes, nil
}
