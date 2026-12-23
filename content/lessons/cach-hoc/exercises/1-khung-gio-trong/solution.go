package exercise

import (
	"cmp"
	"slices"
)

// Range là khoảng [Start, End), tính bằng phút từ 00:00.
type Range struct {
	Start, End int
}

// FreeRanges trả các khoảng trống dài từ 60 phút trong [open, close).
func FreeRanges(open, close int, busy []Range) []Range {
	sorted := slices.Clone(busy)
	slices.SortFunc(sorted, func(a, b Range) int { return cmp.Compare(a.Start, b.Start) })

	var free []Range
	keep := func(from, to int) {
		if to-from >= 60 {
			free = append(free, Range{from, to})
		}
	}
	cursor := open
	for _, b := range sorted {
		keep(cursor, min(b.Start, close))
		cursor = max(cursor, b.End)
	}
	keep(cursor, close)
	return free
}
