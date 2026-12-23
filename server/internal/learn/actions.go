package learn

import (
	"context"
	"math"
	"slices"
	"strings"
	"unicode/utf8"

	"santap/internal/content"
	"santap/internal/judge"
	"santap/internal/progress"
	"santap/internal/srs"
)

const (
	maxNoteRunes = 20000
	freeAttempts = 2 // runs after which the solution opens
)

func unlocked(es ExerciseState) bool { return es.Passed || es.Attempts >= freeAttempts }

// SetStage marks one of the reading stages.
func (s *Service) SetStage(ctx context.Context, lessonID, stage string, done bool) (progress.Progress, error) {
	if _, _, err := s.lesson(lessonID); err != nil {
		return progress.Progress{}, err
	}
	if !progress.Marked(stage) {
		return progress.Progress{}, fail(ErrInvalid, "Chỉ đánh dấu được ba chặng: doan, hieu, lam-theo.")
	}
	if err := s.store.SetStage(ctx, lessonID, stage, done); err != nil {
		return progress.Progress{}, err
	}
	if err := s.touch(ctx, lessonID, "stage"); err != nil {
		return progress.Progress{}, err
	}
	return s.progress(ctx, lessonID)
}

// SubmitQuiz grades the answers. It also puts the cards of the lesson into
// spaced review.
func (s *Service) SubmitQuiz(ctx context.Context, lessonID string, answers [][]float64) (QuizResult, error) {
	_, l, err := s.lesson(lessonID)
	if err != nil {
		return QuizResult{}, err
	}
	if len(answers) != len(l.Quiz) || len(l.Quiz) == 0 {
		return QuizResult{}, fail(ErrInvalid, "Số câu trả lời không khớp với bài kiểm tra. Hãy tải lại trang rồi làm lại.")
	}
	out := QuizResult{Total: len(l.Quiz)}
	for i, q := range l.Quiz {
		v := QuizVerdict{Correct: right(q, answers[i]), Answer: append([]int{}, q.Answer...), Why: q.Why}
		if q.Kind == "number" {
			v.Number = q.Number
		}
		if v.Correct {
			out.Score++
		}
		out.Items = append(out.Items, v)
	}
	if err := s.store.SaveQuizScore(ctx, lessonID, float64(out.Score)/float64(out.Total)); err != nil {
		return QuizResult{}, err
	}
	if err := s.store.EnrollCards(ctx, lessonID, len(l.Cards), srs.New(s.now())); err != nil {
		return QuizResult{}, err
	}
	if err := s.touch(ctx, lessonID, "quiz"); err != nil {
		return QuizResult{}, err
	}
	out.Progress, err = s.progress(ctx, lessonID)
	return out, err
}

func right(q content.QuizItem, answer []float64) bool {
	if q.Kind == "number" {
		return len(answer) == 1 && math.Abs(answer[0]-*q.Number) <= q.Tolerance+1e-9
	}
	got := slices.Clone(answer)
	slices.Sort(got)
	want := make([]float64, len(q.Answer))
	for i, a := range q.Answer {
		want[i] = float64(a)
	}
	slices.Sort(want)
	return slices.Equal(slices.Compact(got), want)
}

// SaveNote stores the learner's own explanation.
func (s *Service) SaveNote(ctx context.Context, lessonID, text string) (progress.Progress, error) {
	if _, _, err := s.lesson(lessonID); err != nil {
		return progress.Progress{}, err
	}
	if utf8.RuneCountInString(text) > maxNoteRunes {
		return progress.Progress{}, fail(ErrInvalid, "Ghi chú quá dài. Hãy rút gọn dưới 20000 ký tự.")
	}
	if err := s.store.SaveNote(ctx, lessonID, text, s.now()); err != nil {
		return progress.Progress{}, err
	}
	if err := s.touch(ctx, lessonID, "note"); err != nil {
		return progress.Progress{}, err
	}
	return s.progress(ctx, lessonID)
}

func (s *Service) SaveDraft(ctx context.Context, lessonID, exID, code string) error {
	if _, _, err := s.exercise(lessonID, exID); err != nil {
		return err
	}
	if err := s.store.SaveDraft(ctx, lessonID, exID, code); err != nil {
		return err
	}
	return s.touch(ctx, lessonID, "draft")
}

// Run judges the code and records the attempt.
func (s *Service) Run(ctx context.Context, lessonID, exID, code string) (RunResult, error) {
	_, ex, err := s.exercise(lessonID, exID)
	if err != nil {
		return RunResult{}, err
	}
	if strings.TrimSpace(code) == "" {
		return RunResult{}, fail(ErrInvalid, "Chưa có code. Hãy viết code rồi bấm chạy.")
	}
	res, err := s.judge.Run(ctx, judge.Request{Kind: ex.Kind, File: ex.File, Code: code, Check: ex.Check, Solution: ex.Solution})
	if err != nil {
		return RunResult{}, err
	}
	// The learner may close the tab now: the finished run must still count.
	ctx = context.WithoutCancel(ctx)
	if err := s.store.RecordRun(ctx, lessonID, exID, code, res.Passed); err != nil {
		return RunResult{}, err
	}
	if err := s.touch(ctx, lessonID, "run"); err != nil {
		return RunResult{}, err
	}
	states, err := s.store.States(ctx)
	if err != nil {
		return RunResult{}, err
	}
	out := RunResult{Result: res, SolutionUnlocked: unlocked(stateOf(states, lessonID).Exercises[exID])}
	out.Progress, err = s.progress(ctx, lessonID)
	return out, err
}

// Solution returns the reference code once it is unlocked.
func (s *Service) Solution(ctx context.Context, lessonID, exID string) (string, error) {
	_, ex, err := s.exercise(lessonID, exID)
	if err != nil {
		return "", err
	}
	states, err := s.store.States(ctx)
	if err != nil {
		return "", err
	}
	if !unlocked(stateOf(states, lessonID).Exercises[exID]) {
		return "", fail(ErrLocked, "Lời giải còn khóa. Hãy tự làm và chạy thử 2 lần, hoặc làm cho đạt.")
	}
	return ex.Solution, nil
}
