package exercise

import "slices"

// Best trả số máy nên cam kết và tổng tiền một ngày.
func Best(load []int, reserved, onDemand int) (n, cost int) {
	if len(load) == 0 {
		return 0, 0
	}
	cost = -1
	for k := range slices.Max(load) + 1 {
		total := 0
		for _, x := range load {
			total += k*reserved + max(0, x-k)*onDemand
		}
		if cost < 0 || total < cost {
			n, cost = k, total
		}
	}
	return n, cost
}
