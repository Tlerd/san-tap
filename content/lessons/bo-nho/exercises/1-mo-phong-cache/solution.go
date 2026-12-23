package exercise

import "slices"

// Simulate đếm số lần trúng và trượt của một cache LRU theo line.
func Simulate(addrs []int, lineSize, capacity int) (hits, misses int) {
	var cache []int // đầu slice là line dùng gần nhất
	for _, a := range addrs {
		line := a / lineSize
		if i := slices.Index(cache, line); i >= 0 {
			hits++
			cache = slices.Delete(cache, i, i+1)
		} else {
			misses++
		}
		cache = slices.Insert(cache, 0, line)
		if len(cache) > capacity {
			cache = cache[:capacity]
		}
	}
	return hits, misses
}
