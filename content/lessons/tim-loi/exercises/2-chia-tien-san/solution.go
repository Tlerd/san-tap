package exercise

// Split chia total đồng cho n người.
func Split(total, n int) []int {
	if n <= 0 || total < 0 {
		return nil
	}
	out := make([]int, n)
	for i := range out {
		out[i] = total / n
		if i < total%n {
			out[i]++
		}
	}
	return out
}
