package exercise

import "time"

type Line struct {
	Ref    string
	Amount int
	At     time.Time
}

type Diff struct{ Ref, Kind string }

// Reconcile tìm chỗ lệch giữa sổ của mình và báo cáo của cổng.
func Reconcile(ours, theirs []Line, cutoff time.Time) []Diff {
	sum := 0
	for _, l := range ours {
		sum += l.Amount
	}
	for _, l := range theirs {
		sum -= l.Amount
	}
	if sum != 0 {
		return []Diff{{"tổng", "amount"}}
	}
	return nil
}
