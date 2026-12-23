package learn

import (
	"context"
	"fmt"
	"time"

	"santap/internal/content"
	"santap/internal/progress"
)

// Service runs the use cases.
type Service struct {
	library Library
	store   Store
	judge   Judge
	now     func() time.Time // its location decides where a day starts
}

func NewService(library Library, store Store, judge Judge, now func() time.Time) *Service {
	return &Service{library: library, store: store, judge: judge, now: now}
}

// lesson finds a lesson that can be opened. Ids are only ever looked up in the
// loaded content, never turned into paths.
func (s *Service) lesson(id string) (*content.Snapshot, *content.Lesson, error) {
	snap := s.library.Snapshot()
	l, ok := snap.Lesson(id)
	if !ok {
		return nil, nil, fail(ErrNotFound, "Bài học này chưa có. Hãy chọn một bài khác trong danh sách.")
	}
	return snap, l, nil
}

func (s *Service) exercise(lessonID, exID string) (*content.Lesson, *content.Exercise, error) {
	_, l, err := s.lesson(lessonID)
	if err != nil {
		return nil, nil, err
	}
	ex, ok := l.Exercise(exID)
	if !ok {
		return nil, nil, fail(ErrNotFound, "Không có bài tập này. Hãy tải lại trang bài học.")
	}
	return l, ex, nil
}

func stateOf(states map[string]*LessonState, id string) *LessonState {
	if st := states[id]; st != nil {
		return st
	}
	return &LessonState{}
}

// progressOf computes the progress of a syllabus entry. lesson may be nil.
func progressOf(entry content.LessonEntry, lesson *content.Lesson, st *LessonState) progress.Progress {
	in := progress.Input{
		Marked: st.Marked, QuizBest: st.QuizBest, Note: st.Note,
		ExercisesTotal: len(entry.Exercises), Touched: len(st.Exercises) > 0,
	}
	if lesson != nil {
		in.ExercisesTotal = len(lesson.Exercises)
		for _, ex := range lesson.Exercises {
			if st.Exercises[ex.ID].Passed {
				in.ExercisesPassed++
			}
		}
	}
	return progress.Compute(in)
}

func (s *Service) progress(ctx context.Context, lessonID string) (progress.Progress, error) {
	snap, l, err := s.lesson(lessonID)
	if err != nil {
		return progress.Progress{}, err
	}
	states, err := s.store.States(ctx)
	if err != nil {
		return progress.Progress{}, err
	}
	_, entry, _ := snap.Find(lessonID)
	return progressOf(entry, l, stateOf(states, lessonID)), nil
}

func (s *Service) touch(ctx context.Context, lessonID, kind string) error {
	if err := s.store.AddActivity(ctx, lessonID, kind, s.now()); err != nil {
		return fmt.Errorf("record activity: %w", err)
	}
	return nil
}
