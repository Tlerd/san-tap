package exercise

import (
	"errors"
	"testing"
	"time"
)

var errDown = errors.New("mất kết nối")

type fakeStore struct {
	ids     []int
	points  map[int]int
	cursors map[string]int
	sizes   []int
	calls   int
	failAt  int // Commit thứ mấy thì lỗi, 0 là không lỗi
}

func newStore(n int) *fakeStore {
	s := &fakeStore{points: map[int]int{}, cursors: map[string]int{}}
	for i := 1; i <= n; i++ {
		s.ids = append(s.ids, i*3)
	}
	return s
}

func (s *fakeStore) NextIDs(after, n int) []int {
	var out []int
	for _, id := range s.ids {
		if id > after && len(out) < n {
			out = append(out, id)
		}
	}
	return out
}

func (s *fakeStore) Commit(runDate string, points map[int]int, cursor int) error {
	s.calls++
	if s.calls == s.failAt {
		return errDown
	}
	for id, p := range points {
		s.points[id] += p
	}
	s.sizes = append(s.sizes, len(points))
	s.cursors[runDate] = cursor
	return nil
}

func (s *fakeStore) Cursor(runDate string) int { return s.cursors[runDate] }

func noLag() time.Duration { return 0 }

func each(t *testing.T, s *fakeStore, wantPoints int) {
	t.Helper()
	for _, id := range s.ids {
		if s.points[id] != wantPoints {
			t.Fatalf("Khách %d muốn %d điểm, đang có %d", id, wantPoints, s.points[id])
		}
	}
}

func TestRun(t *testing.T) {
	t.Run("chia thành lô không quá batch", func(t *testing.T) {
		s := newStore(25)
		if err := Run(s, "d1", 10, time.Second, noLag, func() {}); err != nil {
			t.Fatalf("Muốn chạy xong, nhận lỗi %v", err)
		}
		each(t, s, 10)
		if len(s.sizes) != 3 {
			t.Fatalf("25 khách, lô 10: muốn 3 lần Commit, nhận cỡ các lô %v. Một lô khổng lồ sẽ làm replica trễ", s.sizes)
		}
		for _, n := range s.sizes {
			if n > 10 {
				t.Fatalf("Lô có %d khách, vượt batch = 10", n)
			}
		}
	})
	t.Run("chết giữa chừng rồi chạy lại không cộng hai lần", func(t *testing.T) {
		s := newStore(25)
		s.failAt = 3
		err := Run(s, "d1", 10, time.Second, noLag, func() {})
		if !errors.Is(err, errDown) {
			t.Fatalf("Commit lỗi thì Run phải trả lỗi đó ra, nhận: %v", err)
		}
		if s.calls != 3 {
			t.Fatalf("Sau Commit lỗi phải dừng ngay, nhưng Commit đã được gọi %d lần", s.calls)
		}
		if err := Run(s, "d1", 10, time.Second, noLag, func() {}); err != nil {
			t.Fatalf("Lần chạy lại muốn thành công, nhận: %v", err)
		}
		each(t, s, 10)
	})
	t.Run("chạy lại job đã xong không làm gì", func(t *testing.T) {
		s := newStore(12)
		_ = Run(s, "d1", 5, time.Second, noLag, func() {})
		_ = Run(s, "d1", 5, time.Second, noLag, func() {})
		each(t, s, 10)
	})
	t.Run("ngày mới chạy lại từ đầu", func(t *testing.T) {
		s := newStore(12)
		_ = Run(s, "d1", 5, time.Second, noLag, func() {})
		_ = Run(s, "d2", 5, time.Second, noLag, func() {})
		each(t, s, 20)
	})
	t.Run("replica trễ quá thì chờ trước khi ghi tiếp", func(t *testing.T) {
		s := newStore(6)
		current := 5 * time.Second
		sleeps := 0
		bad := false
		lag := func() time.Duration { return current }
		sleep := func() {
			sleeps++
			current -= 2 * time.Second
			if sleeps > 100 {
				panic("chờ mãi: nhớ đo lại lag sau mỗi lần sleep")
			}
		}
		wrapped := &watch{fakeStore: s, onCommit: func() {
			if current > time.Second {
				bad = true
			}
			current = 5 * time.Second // lô vừa ghi lại làm replica trễ
		}}
		if err := Run(wrapped, "d1", 3, time.Second, lag, sleep); err != nil {
			t.Fatalf("Muốn chạy xong, nhận lỗi %v", err)
		}
		if bad {
			t.Error("Có lô được ghi khi lag còn lớn hơn maxLag. Kiểm tra lag trước mỗi lô, dùng vòng lặp chứ không phải một if")
		}
		if sleeps < 4 {
			t.Errorf("Mỗi lô muốn chờ tới khi lag xuống dưới 1s, tổng số lần sleep chỉ là %d", sleeps)
		}
		each(t, s, 10)
	})
}

type watch struct {
	*fakeStore
	onCommit func()
}

func (w *watch) Commit(runDate string, points map[int]int, cursor int) error {
	w.onCommit()
	return w.fakeStore.Commit(runDate, points, cursor)
}
