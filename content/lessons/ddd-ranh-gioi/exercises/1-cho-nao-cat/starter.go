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
	both := 0
	for _, c := range changes {
		if slices.Contains(c.Parts, a) && slices.Contains(c.Parts, b) {
			both++
		}
	}
	ratio := float64(both) / float64(len(changes))
	return Verdict{Split: ratio <= limit, Reason: "tach", Ratio: ratio}
}
