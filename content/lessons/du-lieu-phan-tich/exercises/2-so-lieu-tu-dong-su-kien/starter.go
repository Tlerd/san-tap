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
	total map[string]int
}

func NewRollup() *Rollup { return &Rollup{total: map[string]int{}} }

// Apply đang cộng mọi sự kiện đã thu tiền.
func (r *Rollup) Apply(c Change) {
	if c.Paid {
		r.total[c.Day] += c.Amount
	}
}

func (r *Rollup) Total(day string) int { return r.total[day] }
