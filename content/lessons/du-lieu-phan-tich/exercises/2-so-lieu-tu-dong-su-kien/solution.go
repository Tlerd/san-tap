package exercise

type Change struct {
	ID      int
	LSN     int64
	Deleted bool
	Day     string
	Paid    bool
	Amount  int
}

type Rollup struct {
	last  map[int]Change
	total map[string]int
}

func NewRollup() *Rollup { return &Rollup{last: map[int]Change{}, total: map[string]int{}} }

func (r *Rollup) add(c Change, sign int) {
	if !c.Deleted && c.Paid {
		r.total[c.Day] += sign * c.Amount
	}
}

func (r *Rollup) Apply(c Change) {
	old, seen := r.last[c.ID]
	if seen && c.LSN <= old.LSN {
		return
	}
	if seen {
		r.add(old, -1)
	}
	r.add(c, 1)
	r.last[c.ID] = c
}

func (r *Rollup) Total(day string) int { return r.total[day] }
