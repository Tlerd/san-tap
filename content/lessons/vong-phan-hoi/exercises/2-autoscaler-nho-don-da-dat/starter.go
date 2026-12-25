package exercise

import "math"

type Controller struct {
	PerMachine float64
	Min        int
	Window     int
}

// Decide hiện chỉ nhìn máy đang chạy và phản ứng ngay theo cả hai chiều.
func (c *Controller) Decide(load float64, ready, pending int) int {
	want := max(c.Min, int(math.Ceil(load/c.PerMachine)))
	return want - ready
}
