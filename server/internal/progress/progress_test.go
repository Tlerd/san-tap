package progress

import (
	"strings"
	"testing"
)

func TestCompute(t *testing.T) {
	score := func(v float64) *float64 { return &v }
	full := Input{
		Marked:          map[string]bool{Predict: true, Grasp: true, Follow: true},
		ExercisesPassed: 2, ExercisesTotal: 2,
		QuizBest: score(0.8), Note: strings.Repeat("ữ", 80),
	}
	if p := Compute(full); p.Status != "done" || p.Pct != 100 {
		t.Fatalf("%+v", p)
	}
	cases := map[string]func(*Input){
		"note of 79 runes":  func(in *Input) { in.Note = strings.Repeat("ữ", 79) },
		"quiz below 0.8":    func(in *Input) { in.QuizBest = score(0.79) },
		"one exercise left": func(in *Input) { in.ExercisesPassed = 1 },
		"stage not marked":  func(in *Input) { in.Marked = map[string]bool{Predict: true, Grasp: true} },
	}
	for name, change := range cases {
		in := full
		change(&in)
		if p := Compute(in); p.Status != "learning" || p.Pct != 83 {
			t.Errorf("%s: %+v", name, p)
		}
	}
	if p := Compute(Input{ExercisesTotal: 2}); p.Status != "new" || p.Pct != 0 || len(p.Stages) != 6 {
		t.Fatalf("%+v", p)
	}
}
