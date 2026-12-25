package exercise

// LowerBound trả chỉ số đầu tiên có a[i] >= x, hoặc len(a).
func LowerBound(a []int, x int) int {
	return 0
}

// CountBetween đếm các phần tử trong [from, to).
func CountBetween(starts []int, from, to int) int {
	n := 0
	for _, s := range starts {
		if s >= from && s < to {
			n++
		}
	}
	return n
}
