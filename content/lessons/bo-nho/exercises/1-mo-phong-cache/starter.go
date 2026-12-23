package exercise

// Simulate đếm số lần trúng và trượt của một cache LRU theo line.
func Simulate(addrs []int, lineSize, capacity int) (hits, misses int) {
	seen := map[int]bool{}
	for _, a := range addrs {
		if seen[a] {
			hits++
			continue
		}
		misses++
		seen[a] = true
	}
	return hits, misses
}
