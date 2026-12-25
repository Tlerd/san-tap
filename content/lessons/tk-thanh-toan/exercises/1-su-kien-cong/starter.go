package exercise

type Payment struct {
	State  string
	Amount int
	Seen   map[string]bool
}

type Event struct {
	ID, Type string
	Amount   int
}

// Apply áp một sự kiện của cổng, trả ý định mới và việc cần làm.
func Apply(p Payment, e Event) (Payment, string) {
	p.State = e.Type
	if e.Type == "succeeded" {
		return p, "confirm"
	}
	return p, ""
}
