package exercise

type Constraint struct {
	Source      string
	MaxCost     int // 0 nghĩa là không giới hạn
	MaxWeeks    int // 0 nghĩa là không giới hạn
	NoNewOnCall bool
}

type Option struct {
	Name      string
	Cost      int // tiền thêm mỗi tháng
	Weeks     int
	NewOnCall bool
}

type Verdict struct {
	Name       string
	Violations []string
	Kept       bool
}

func Screen(cons []Constraint, opts []Option) []Verdict {
	var out []Verdict
	for _, o := range opts {
		v := Verdict{Name: o.Name, Kept: true}
		for _, c := range cons {
			if o.Cost > c.MaxCost {
				v.Violations = append(v.Violations, c.Source)
				v.Kept = false
				break
			}
		}
		out = append(out, v)
	}
	return out
}
