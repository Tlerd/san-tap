package exercise

// Range là khoảng [Start, End), tính bằng phút từ 00:00.
type Range struct {
	Start, End int
}

// FreeRanges trả các khoảng trống dài từ 60 phút trong [open, close).
func FreeRanges(open, close int, busy []Range) []Range {
	var free []Range
	cursor := open
	for _, b := range busy {
		free = append(free, Range{cursor, b.Start})
		cursor = b.End
	}
	return free
}
