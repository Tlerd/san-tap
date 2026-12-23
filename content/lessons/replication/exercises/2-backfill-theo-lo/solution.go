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
	cursor := store.Cursor(runDate)
	for {
		for lag() > maxLag {
			sleep()
		}
		ids := store.NextIDs(cursor, batch)
		if len(ids) == 0 {
			return nil
		}
		points := make(map[int]int, len(ids))
		for _, id := range ids {
			points[id] = Points
		}
		if err := store.Commit(runDate, points, ids[len(ids)-1]); err != nil {
			return err
		}
		cursor = ids[len(ids)-1]
	}
}
