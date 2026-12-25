package exercise

import "slices"

// Best trả số máy nên cam kết và tổng tiền một ngày.
func Best(load []int, reserved, onDemand int) (n, cost int) {
	if len(load) == 0 {
		return 0, 0
	}
	// Mua bằng đỉnh cho chắc.
	n = slices.Max(load)
	return n, n * reserved * len(load)
}
