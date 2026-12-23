package exercise

import (
	"errors"
	"sync"
	"testing"
)

type spyRepo struct{ calls int }

func (s *spyRepo) Add(b Booking) (Booking, error) { s.calls++; return b, nil }
func (s *spyRepo) ByCourt(int) ([]Booking, error) { return nil, nil }

func add(t *testing.T, r Repo, court, start, end int) Booking {
	t.Helper()
	b, err := r.Add(Booking{CourtID: court, Start: start, End: end})
	if err != nil {
		t.Fatalf("Add sân %d từ %d tới %d phải được, nhận %v", court, start, end, err)
	}
	return b
}

func TestContractAndUseCase(t *testing.T) {
	t.Run("gán ID từ 1 và khác nhau", func(t *testing.T) {
		r := NewMemoryRepo()
		a, b := add(t, r, 1, 600, 660), add(t, r, 2, 600, 660)
		if a.ID != 1 || b.ID != 2 {
			t.Errorf("Muốn ID 1 và 2, nhận %d và %d", a.ID, b.ID)
		}
	})

	t.Run("trùng bị từ chối, sát nhau và sân khác thì được", func(t *testing.T) {
		r := NewMemoryRepo()
		add(t, r, 1, 600, 660)
		if _, err := r.Add(Booking{CourtID: 1, Start: 630, End: 690}); !errors.Is(err, ErrTaken) {
			t.Errorf("Trùng một phần: muốn ErrTaken, nhận %v", err)
		}
		add(t, r, 1, 660, 720)
		add(t, r, 1, 540, 600)
		add(t, r, 2, 600, 660)
	})

	t.Run("ByCourt lọc theo sân và trả bản sao", func(t *testing.T) {
		r := NewMemoryRepo()
		add(t, r, 1, 600, 660)
		add(t, r, 2, 600, 660)
		got, _ := r.ByCourt(1)
		if len(got) != 1 || got[0].CourtID != 1 {
			t.Fatalf("Muốn đúng 1 đơn của sân 1, nhận %+v", got)
		}
		got[0].Start = 0
		again, _ := r.ByCourt(1)
		if again[0].Start != 600 {
			t.Errorf("Sửa slice trả về đã làm đổi dữ liệu trong repo: database thật không làm vậy")
		}
	})

	t.Run("50 lời gọi cùng lúc, đúng một được", func(t *testing.T) {
		r := NewMemoryRepo()
		var wg sync.WaitGroup
		var mu sync.Mutex
		ok := 0
		for range 50 {
			wg.Go(func() {
				if _, err := r.Add(Booking{CourtID: 1, Start: 600, End: 660}); err == nil {
					mu.Lock()
					ok++
					mu.Unlock()
				}
			})
		}
		wg.Wait()
		if ok != 1 {
			t.Errorf("Muốn đúng 1 lần thành công, nhận %d", ok)
		}
	})

	t.Run("use case chặn yêu cầu sai trước khi tới repo", func(t *testing.T) {
		spy := &spyRepo{}
		u := BookCourt{Repo: spy, Now: func() int { return 1000 }}
		if _, err := u.Run(1, 1200, 1200); !errors.Is(err, ErrBadTime) {
			t.Errorf("Giờ kết thúc bằng giờ bắt đầu: muốn ErrBadTime, nhận %v", err)
		}
		if _, err := u.Run(1, 1059, 1119); !errors.Is(err, ErrTooLate) {
			t.Errorf("Còn 59 phút: muốn ErrTooLate, nhận %v", err)
		}
		if spy.calls != 0 {
			t.Errorf("Yêu cầu sai không được gọi repo, đã gọi %d lần", spy.calls)
		}
		if _, err := u.Run(1, 1060, 1120); err != nil || spy.calls != 1 {
			t.Errorf("Còn đúng 60 phút thì được: nhận lỗi %v, %d lần gọi repo", err, spy.calls)
		}
	})
}
