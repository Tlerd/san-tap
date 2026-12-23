// Package learn holds the use cases of the app. It knows nothing about HTTP or
// SQL: it asks for what it needs through the interfaces in this file.
package learn

import (
	"context"
	"time"

	"santap/internal/content"
	"santap/internal/judge"
	"santap/internal/srs"
)

// Library gives the current lesson content.
type Library interface {
	Snapshot() *content.Snapshot
}

// Judge runs learner code.
type Judge interface {
	Run(ctx context.Context, req judge.Request) (judge.Result, error)
}

// Store keeps what the learner did.
type Store interface {
	States(ctx context.Context) (map[string]*LessonState, error)
	SetStage(ctx context.Context, lessonID, stage string, done bool) error
	SaveQuizScore(ctx context.Context, lessonID string, score float64) error
	SaveNote(ctx context.Context, lessonID, text string, at time.Time) error
	SaveDraft(ctx context.Context, lessonID, exID, code string) error
	// RecordRun saves the code, adds one attempt and keeps passed once true.
	RecordRun(ctx context.Context, lessonID, exID, code string, passed bool) error

	// EnrollCards adds the cards that have no schedule yet.
	EnrollCards(ctx context.Context, lessonID string, count int, initial srs.State) error
	Cards(ctx context.Context) ([]CardState, error)
	// UpdateCard reads and writes one schedule in a single transaction.
	// It returns ErrNotFound for a card that is not enrolled.
	UpdateCard(ctx context.Context, lessonID string, index int, change func(srs.State) srs.State) (srs.State, error)

	AddActivity(ctx context.Context, lessonID, kind string, at time.Time) error
	// Activity returns all events, oldest first.
	Activity(ctx context.Context) ([]Event, error)
}

// LessonState is the saved work of one lesson.
type LessonState struct {
	Marked    map[string]bool
	QuizBest  *float64
	Note      string
	NoteAt    time.Time
	Exercises map[string]ExerciseState
}

type ExerciseState struct {
	Draft    *string
	Attempts int
	Passed   bool
}

type CardState struct {
	LessonID string
	Index    int
	srs.State
}

type Event struct {
	LessonID string
	At       time.Time
}
