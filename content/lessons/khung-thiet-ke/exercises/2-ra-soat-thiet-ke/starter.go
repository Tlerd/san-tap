package exercise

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
		if !served[r.ID] {
			out = append(out, "uncovered:"+r.ID)
		}
	}
	return out
}

func DeepDive(d Design, target float64, n int) []string {
	var out []string
	for _, p := range d.Parts {
		if p.Peak/p.Cap > target {
			out = append(out, p.Name)
		}
	}
	return out
}
