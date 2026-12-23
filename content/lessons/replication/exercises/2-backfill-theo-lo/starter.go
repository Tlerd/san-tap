package exercise

import "time"

type Store interface {
	// NextIDs trả tối đa n id khách lớn hơn after, theo thứ tự tăng dần.
	NextIDs(after, n int) []int
	// Commit cộng điểm và lưu cursor của runDate trong một transaction.
	Commit(runDate string, points map[int]int, cursor int) error
	// Cursor trả id cuối cùng đã làm của runDate, 0 nếu chưa làm gì.
	Cursor(runDate string) int
}

const Points = 10

func Run(store Store, runDate string, batch int, maxLag time.Duration, lag func() time.Duration, sleep func()) error {
	points := map[int]int{}
	last := 0
	for _, id := range store.NextIDs(0, 1_000_000) {
		points[id] = Points
		last = id
	}
	return store.Commit(runDate, points, last)
}
