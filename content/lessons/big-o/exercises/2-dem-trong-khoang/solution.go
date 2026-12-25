package exercise

// LowerBound trả chỉ số đầu tiên có a[i] >= x, hoặc len(a).
func LowerBound(a []int, x int) int {
	lo, hi := 0, len(a)
	for lo < hi {
		mid := (lo + hi) / 2
		if a[mid] < x {
			lo = mid + 1
		} else {
			hi = mid
		}
	}
	return lo
}

// CountBetween đếm các phần tử trong [from, to).
func CountBetween(starts []int, from, to int) int {
	if to <= from {
		return 0
	}
	return LowerBound(starts, to) - LowerBound(starts, from)
}
