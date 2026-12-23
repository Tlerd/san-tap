package exercise

import "slices"

// With trả danh sách giờ có thêm h.
func With(hours []int, h int) []int {
	out := slices.Clone(hours)
	if !slices.Contains(out, h) {
		out = append(out, h)
	}
	slices.Sort(out)
	return out
}

// Without trả danh sách giờ không còn h.
func Without(hours []int, h int) []int {
	out := []int{}
	for _, x := range hours {
		if x != h {
			out = append(out, x)
		}
	}
	return out
}
