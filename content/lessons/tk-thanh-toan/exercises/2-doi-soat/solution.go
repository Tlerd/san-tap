package exercise

import (
	"cmp"
	"maps"
	"slices"
	"time"
)

type Line struct {
	Ref    string
	Amount int
	At     time.Time
}

type Diff struct{ Ref, Kind string }

type key struct {
	ref    string
	refund bool
}

type group struct {
	sum, n    int
	allRecent bool
}

func index(lines []Line, cutoff time.Time) map[key]group {
	out := map[key]group{}
	for _, l := range lines {
		k := key{l.Ref, l.Amount < 0}
		g, ok := out[k]
		if !ok {
			g.allRecent = true
		}
		g.sum += l.Amount
		g.n++
		g.allRecent = g.allRecent && l.At.After(cutoff)
		out[k] = g
	}
	return out
}

// Reconcile tìm chỗ lệch giữa sổ của mình và báo cáo của cổng.
func Reconcile(ours, theirs []Line, cutoff time.Time) []Diff {
	a, b := index(ours, cutoff), index(theirs, cutoff)
	found := map[Diff]bool{}
	for k, g := range a {
		h, ok := b[k]
		switch {
		case !ok && !g.allRecent:
			found[Diff{k.ref, "missing_provider"}] = true
		case ok && h.sum != g.sum:
			found[Diff{k.ref, "amount"}] = true
		}
	}
	for k, h := range b {
		if _, ok := a[k]; !ok {
			found[Diff{k.ref, "missing_ours"}] = true
		}
		if !k.refund && h.n > 1 {
			found[Diff{k.ref, "double_charge"}] = true
		}
	}
	return slices.SortedFunc(maps.Keys(found), func(x, y Diff) int {
		return cmp.Or(cmp.Compare(x.Ref, y.Ref), cmp.Compare(x.Kind, y.Kind))
	})
}
