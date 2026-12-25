package exercise

import "slices"

type Change struct{ Parts []string } // các phần mà một việc đã chạm

type Invariant struct {
	Name  string
	Parts []string
}

type Verdict struct {
	Split  bool
	Reason string
	Ratio  float64
}

func Judge(changes []Change, invs []Invariant, a, b string, limit float64, minSample int) Verdict {
	for _, v := range invs {
		if slices.Contains(v.Parts, a) && slices.Contains(v.Parts, b) {
			return Verdict{Reason: "invariant:" + v.Name}
		}
	}
	var na, nb, both int
	for _, c := range changes {
		hasA, hasB := slices.Contains(c.Parts, a), slices.Contains(c.Parts, b)
		if hasA {
			na++
		}
		if hasB {
			nb++
		}
		if hasA && hasB {
			both++
		}
	}
	small := min(na, nb)
	if small < max(minSample, 1) {
		return Verdict{Reason: "chua-du"}
	}
	ratio := float64(both) / float64(small)
	if ratio > limit {
		return Verdict{Reason: "doi-cung", Ratio: ratio}
	}
	return Verdict{Split: true, Reason: "tach", Ratio: ratio}
}
