package learn

import (
	"time"

	"santap/internal/content"
	"santap/internal/judge"
	"santap/internal/progress"
)

// The types below are the JSON shapes of the HTTP contract.

type LessonRef struct {
	ID        string            `json:"id"`
	Title     string            `json:"title"`
	Minutes   int               `json:"minutes"`
	Summary   string            `json:"summary"`
	Available bool              `json:"available"`
	Scenes    []string          `json:"scenes"`
	Sims      []string          `json:"sims"`
	Progress  progress.Progress `json:"progress"`
}

type Track struct {
	ID      string      `json:"id"`
	Title   string      `json:"title"`
	Level   string      `json:"level"`
	Summary string      `json:"summary"`
	Lessons []LessonRef `json:"lessons"`
}

type Continue struct {
	ID         string `json:"id"`
	Title      string `json:"title"`
	TrackTitle string `json:"trackTitle"`
}

type Today struct {
	ContinueLesson *Continue `json:"continueLesson"`
	DueCount       int       `json:"dueCount"`
	Streak         int       `json:"streak"`
	MinutesToday   int       `json:"minutesToday"`
}

type Catalog struct {
	Tracks []Track        `json:"tracks"`
	Today  Today          `json:"today"`
	Paths  []content.Path `json:"paths"` // never null
}

type Link struct {
	ID    string `json:"id"`
	Title string `json:"title"`
}

type TrackRef struct {
	ID    string `json:"id"`
	Title string `json:"title"`
	Level string `json:"level"`
}

// QuizQuestion is a quiz item without its answer.
type QuizQuestion struct {
	Kind    string   `json:"kind"`
	Q       string   `json:"q"`
	Options []string `json:"options,omitempty"`
	Unit    string   `json:"unit,omitempty"`
}

type Exercise struct {
	ID               string          `json:"id"`
	Title            string          `json:"title"`
	Kind             string          `json:"kind"`
	File             string          `json:"file"`
	Lang             string          `json:"lang"`
	Level            int             `json:"level"`
	Prompt           []content.Block `json:"prompt"`
	Hints            []string        `json:"hints"`
	Starter          string          `json:"starter"`
	Draft            *string         `json:"draft"`
	Attempts         int             `json:"attempts"`
	Passed           bool            `json:"passed"`
	SolutionUnlocked bool            `json:"solutionUnlocked"`
}

type Lesson struct {
	LessonRef
	Track     TrackRef         `json:"track"`
	Goals     []string         `json:"goals"`
	Sources   []content.Source `json:"sources"`
	Stages    []content.Stage  `json:"stages"`
	Quiz      []QuizQuestion   `json:"quiz"`
	Exercises []Exercise       `json:"exercises"`
	Note      string           `json:"note"`
	Prev      *Link            `json:"prev,omitempty"`
	Next      *Link            `json:"next,omitempty"`
}

type QuizVerdict struct {
	Correct bool     `json:"correct"`
	Answer  []int    `json:"answer"`
	Number  *float64 `json:"number,omitempty"`
	Why     string   `json:"why"`
}

type QuizResult struct {
	Score    int               `json:"score"` // number of right answers
	Total    int               `json:"total"`
	Items    []QuizVerdict     `json:"items"`
	Progress progress.Progress `json:"progress"`
}

type RunResult struct {
	judge.Result
	Progress         progress.Progress `json:"progress"`
	SolutionUnlocked bool              `json:"solutionUnlocked"`
}

type Card struct {
	ID          string `json:"id"`
	LessonID    string `json:"lessonId"`
	LessonTitle string `json:"lessonTitle"`
	TrackTitle  string `json:"trackTitle"`
	Front       string `json:"front"`
	Back        string `json:"back"`
	Reps        int    `json:"reps"`
}

type Review struct {
	Due       []Card     `json:"due"`
	DueCount  int        `json:"dueCount"`
	NextDueAt *time.Time `json:"nextDueAt,omitempty"`
}

type Graded struct {
	DueAt        time.Time `json:"dueAt"`
	IntervalDays float64   `json:"intervalDays"`
}

type Note struct {
	LessonID  string    `json:"lessonId"`
	Title     string    `json:"title"`
	Text      string    `json:"text"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type DayCount struct {
	Date  string `json:"date"`
	Count int    `json:"count"`
}

type Stats struct {
	Streak          int        `json:"streak"`
	Days            []DayCount `json:"days"`
	LessonsDone     int        `json:"lessonsDone"`
	LessonsTotal    int        `json:"lessonsTotal"`
	ExercisesPassed int        `json:"exercisesPassed"`
	ExercisesTotal  int        `json:"exercisesTotal"`
	CardsTotal      int        `json:"cardsTotal"`
	DueCount        int        `json:"dueCount"`
}

type Hit struct {
	LessonID string `json:"lessonId"`
	Title    string `json:"title"`
	Track    string `json:"track"`
	Snippet  string `json:"snippet"`
}
