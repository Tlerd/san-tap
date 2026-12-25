package exercise

import (
	"cmp"
	"slices"
	"strings"
)

type Control struct {
	ID   string
	L, I int // điểm khả năng và điểm thiệt hại mà biện pháp trừ đi
}

// Likelihood và Impact theo thang ví dụ 1..3.
type Threat struct {
	ID                 string
	Likelihood, Impact int
	Controls           []Control
}

type Result struct {
	ID            string
	Score, Impact int
}

// Rank trả danh sách mối đe dọa, rủi ro còn lại cao nhất đứng đầu.
func Rank(threats []Threat, on map[string]bool) []Result {
	out := make([]Result, 0, len(threats))
	for _, t := range threats {
		l, i := t.Likelihood, t.Impact
		for _, c := range t.Controls {
			if on[c.ID] {
				l -= c.L
				i -= c.I
			}
		}
		l, i = max(1, l), max(1, i)
		out = append(out, Result{ID: t.ID, Score: l * i, Impact: i})
	}
	slices.SortFunc(out, func(a, b Result) int {
		return cmp.Or(b.Score-a.Score, b.Impact-a.Impact, strings.Compare(a.ID, b.ID))
	})
	return out
}
