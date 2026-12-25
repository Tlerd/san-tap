package exercise

import (
	"cmp"
	"slices"
)

type Requirement struct {
	ID, Metric string
}

type Part struct {
	Name      string
	Serves    []string
	Peak, Cap float64 // yêu cầu mỗi giây lúc đỉnh, và sức chịu đã đo
	Instances int
	Critical  bool
	OnFail    string // phần nào gánh khi nó hỏng
}

type Design struct {
	Reqs  []Requirement
	Parts []Part
}

func Review(d Design) []string {
	served := map[string]bool{}
	for _, p := range d.Parts {
		for _, id := range p.Serves {
			served[id] = true
		}
	}
	var out []string
	for _, r := range d.Reqs {
		if !served[r.ID] || r.Metric == "" {
			out = append(out, "uncovered:"+r.ID)
		}
	}
	for _, p := range d.Parts {
		if p.Peak > 0 && p.Cap == 0 {
			out = append(out, "unmeasured:"+p.Name)
		}
		if p.Critical && p.Instances < 2 && p.OnFail == "" {
			out = append(out, "spof:"+p.Name)
		}
	}
	return out
}

func DeepDive(d Design, target float64, n int) []string {
	type load struct {
		name  string
		ratio float64
	}
	var out []string
	var hot []load
	for _, p := range d.Parts {
		switch {
		case p.Peak <= 0:
		case p.Cap == 0:
			out = append(out, p.Name)
		case p.Peak/p.Cap > target:
			hot = append(hot, load{p.Name, p.Peak / p.Cap})
		}
	}
	slices.SortStableFunc(hot, func(a, b load) int { return cmp.Compare(b.ratio, a.ratio) })
	for _, h := range hot {
		out = append(out, h.name)
	}
	return out[:min(n, len(out))]
}
