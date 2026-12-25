package exercise

import (
	"math"
	"slices"
)

type Controller struct {
	PerMachine float64
	Min        int
	Window     int
	history    []int
}

func (c *Controller) Decide(load float64, ready, pending int) int {
	want := max(c.Min, int(math.Ceil(load/c.PerMachine)))
	c.history = append(c.history, want)
	if len(c.history) > c.Window {
		c.history = c.history[1:]
	}
	if want > ready+pending {
		return want - ready - pending
	}
	peak := slices.Max(c.history)
	if len(c.history) == c.Window && pending == 0 && peak < ready {
		return peak - ready
	}
	return 0
}
