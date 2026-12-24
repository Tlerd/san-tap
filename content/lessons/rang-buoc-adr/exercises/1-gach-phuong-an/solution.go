package exercise

import "slices"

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
		v := Verdict{Name: o.Name}
		for _, c := range cons {
			broken := c.MaxCost > 0 && o.Cost > c.MaxCost ||
				c.MaxWeeks > 0 && o.Weeks > c.MaxWeeks ||
				c.NoNewOnCall && o.NewOnCall
			if broken && !slices.Contains(v.Violations, c.Source) {
				v.Violations = append(v.Violations, c.Source)
			}
		}
		v.Kept = len(v.Violations) == 0
		out = append(out, v)
	}
	return out
}
