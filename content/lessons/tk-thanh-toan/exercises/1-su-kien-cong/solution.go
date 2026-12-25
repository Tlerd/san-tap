package exercise

import "maps"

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
	if p.Seen[e.ID] {
		return p, ""
	}
	p.Seen = maps.Clone(p.Seen)
	if p.Seen == nil {
		p.Seen = map[string]bool{}
	}
	p.Seen[e.ID] = true
	if p.State == "succeeded" {
		return p, ""
	}
	switch e.Type {
	case "processing":
		if p.State == "created" || p.State == "failed" {
			p.State = "processing"
		}
	case "failed":
		if p.State == "created" || p.State == "processing" {
			p.State = "failed"
		}
	case "succeeded":
		if e.Amount != p.Amount {
			return p, "review"
		}
		action := "confirm"
		if p.State == "canceled" {
			action = "refund"
		}
		p.State = "succeeded"
		return p, action
	}
	return p, ""
}
