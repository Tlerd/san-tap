package exercise

import (
	"errors"
	"sync"
	"testing"
	"time"
)

type slowRepo struct {
	mu   sync.Mutex
	rows []Booking
	gate map[int]chan struct{} // sân nào có gate thì HasOverlap chờ gate mở
	in   chan int              // báo sân đang nằm trong HasOverlap
}

func (r *slowRepo) HasOverlap(courtID, start, end int) bool {
	r.mu.Lock()
	taken := false
	for _, b := range r.rows {
		if b.CourtID == courtID && b.Start < end && start < b.End {
			taken = true
		}
	}
	gate := r.gate[courtID]
	r.mu.Unlock()
	if r.in != nil {
		r.in <- courtID
	}
	if gate != nil {
		<-gate
	} else {
		time.Sleep(2 * time.Millisecond) // khoảng hở cho người khác chen vào
	}
	return taken
}

func (r *slowRepo) Insert(b Booking) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.rows = append(r.rows, b)
}

func TestBook(t *testing.T) {
	t.Run("50 người cùng đặt một khung giờ, đúng một người được", func(t *testing.T) {
		repo := &slowRepo{}
		s := NewService(repo)
		var wg sync.WaitGroup
		errs := make(chan error, 50)
		for range 50 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				errs <- s.Book(Booking{CourtID: 3, Start: 1140, End: 1200})
			}()
		}
		wg.Wait()
		close(errs)
		ok := 0
		for err := range errs {
			if err == nil {
				ok++
			} else if !errors.Is(err, ErrTaken) {
				t.Fatalf("Người tới sau phải nhận ErrTaken, nhận: %v", err)
			}
		}
		if ok != 1 || len(repo.rows) != 1 {
			t.Fatalf("Muốn đúng 1 người đặt được, có %d người và %d dòng trong bảng", ok, len(repo.rows))
		}
	})

	t.Run("hai khung giờ đứng cạnh nhau đều đặt được", func(t *testing.T) {
		s := NewService(&slowRepo{})
		if err := s.Book(Booking{CourtID: 3, Start: 1140, End: 1200}); err != nil {
			t.Fatalf("Đặt 19:00-20:00 phải được, nhận: %v", err)
		}
		if err := s.Book(Booking{CourtID: 3, Start: 1200, End: 1260}); err != nil {
			t.Fatalf("Đặt 20:00-21:00 ngay sau đó phải được, nhận: %v", err)
		}
	})

	t.Run("trùng một phần cũng bị từ chối", func(t *testing.T) {
		s := NewService(&slowRepo{})
		_ = s.Book(Booking{CourtID: 3, Start: 1170, End: 1230})
		if err := s.Book(Booking{CourtID: 3, Start: 1140, End: 1200}); !errors.Is(err, ErrTaken) {
			t.Fatalf("Đặt 19:00-20:00 khi đã có 19:30-20:30: muốn ErrTaken, nhận: %v", err)
		}
	})

	t.Run("sân 5 không phải chờ sân 3", func(t *testing.T) {
		gate := make(chan struct{})
		repo := &slowRepo{gate: map[int]chan struct{}{3: gate}, in: make(chan int, 10)}
		s := NewService(repo)
		done3 := make(chan struct{})
		go func() {
			_ = s.Book(Booking{CourtID: 3, Start: 1140, End: 1200})
			close(done3)
		}()
		<-repo.in // sân 3 đang dở
		done5 := make(chan error, 1)
		go func() { done5 <- s.Book(Booking{CourtID: 5, Start: 1140, End: 1200}) }()
		select {
		case err := <-done5:
			if err != nil {
				t.Errorf("Đặt sân 5 phải được, nhận: %v", err)
			}
		case <-time.After(500 * time.Millisecond):
			t.Error("Đặt sân 5 bị kẹt vì sân 3 đang dở. Hãy khóa theo từng sân, đừng dùng một khóa chung")
		}
		close(gate)
		<-done3
	})
}
