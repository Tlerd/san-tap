// Package progress holds the rules that turn what the learner did into the
// state of a lesson.
package progress

import (
	"strings"
	"unicode/utf8"
)

const (
	Predict = "doan"
	Grasp   = "hieu"
	Follow  = "lam-theo"
	Code    = "tu-code"    // computed
	Recall  = "nho-lai"    // computed
	Explain = "giai-thich" // computed

	passScore = 0.8
	noteRunes = 80
)

// Marked reports whether the learner sets this stage by hand.
func Marked(stage string) bool { return stage == Predict || stage == Grasp || stage == Follow }

type Input struct {
	Marked          map[string]bool
	ExercisesPassed int
	ExercisesTotal  int
	QuizBest        *float64 // 0..1, nil before the first quiz
	Note            string
	Touched         bool // any saved work, such as a draft or a run
}

type Progress struct {
	Stages          map[string]bool `json:"stages"`
	QuizBest        *float64        `json:"quizBest"`
	ExercisesPassed int             `json:"exercisesPassed"`
	ExercisesTotal  int             `json:"exercisesTotal"`
	Status          string          `json:"status"`
	Pct             int             `json:"pct"` // 0..100
}

func Compute(in Input) Progress {
	stages := map[string]bool{
		Predict: in.Marked[Predict],
		Grasp:   in.Marked[Grasp],
		Follow:  in.Marked[Follow],
		Code:    in.ExercisesTotal > 0 && in.ExercisesPassed == in.ExercisesTotal,
		Recall:  in.QuizBest != nil && *in.QuizBest >= passScore,
		Explain: utf8.RuneCountInString(strings.TrimSpace(in.Note)) >= noteRunes,
	}
	count := 0
	for _, ok := range stages {
		if ok {
			count++
		}
	}
	done := stages[Predict] && stages[Grasp] && stages[Follow] && in.ExercisesPassed == in.ExercisesTotal &&
		stages[Recall] && stages[Explain]
	status := "new"
	switch {
	case done:
		status = "done"
	case count > 0 || in.QuizBest != nil || in.Touched || strings.TrimSpace(in.Note) != "":
		status = "learning"
	}
	pct := count * 100 / len(stages)
	if done {
		pct = 100 // a lesson without exercises has no tu-code stage to earn
	}
	return Progress{
		Stages: stages, QuizBest: in.QuizBest,
		ExercisesPassed: in.ExercisesPassed, ExercisesTotal: in.ExercisesTotal,
		Status: status, Pct: pct,
	}
}
