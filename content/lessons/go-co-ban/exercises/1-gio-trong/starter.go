package exercise

// With trả danh sách giờ có thêm h.
func With(hours []int, h int) []int {
	return append(hours, h) // chạy thử được, nhưng đã đủ an toàn chưa?
}

// Without trả danh sách giờ không còn h.
func Without(hours []int, h int) []int {
	for i, x := range hours {
		if x == h {
			return append(hours[:i], hours[i+1:]...)
		}
	}
	return hours
}
