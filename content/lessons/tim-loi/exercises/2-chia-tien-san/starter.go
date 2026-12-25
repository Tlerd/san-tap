package exercise

// Split chia total đồng cho n người.
func Split(total, n int) []int {
	out := make([]int, n)
	for i := range out {
		out[i] = total / n
	}
	return out
}
