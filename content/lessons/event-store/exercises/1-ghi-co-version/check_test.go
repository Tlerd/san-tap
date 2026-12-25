package exercise

import (
	"errors"
	"sync"
	"testing"
)

const day = "court-3/2026-12-25"

// racer chen một sự kiện của người khác vào ngay trước mỗi lần Append, tối đa n lần.
type racer struct {
	*MemStore
	n       int
	slot    string
	appends int
}

func (r *racer) Append(stream string, expected int, e Event) error {
	r.appends++
	if r.n > 0 {
		r.n--
		cur := r.MemStore.Load(stream)
		_ = r.MemStore.Append(stream, len(cur), Event{Type: "SlotBooked", Slot: r.slot, User: "người khác"})
	}
	return r.MemStore.Append(stream, expected, e)
}

func count(events []Event, slot string) int {
	n := 0
	for _, e := range events {
		if e.Slot == slot && e.Type == "SlotBooked" {
			n++
		}
	}
	return n
}

func TestBook(t *testing.T) {
	t.Run("Append sai version bị từ chối và không ghi gì", func(t *testing.T) {
		s := NewMemStore()
		if err := s.Append(day, 0, Event{Type: "SlotBooked", Slot: "18:00", User: "An"}); err != nil {
			t.Fatalf("Ghi vào stream rỗng với expected 0 phải được, nhận %v", err)
		}
		err := s.Append(day, 0, Event{Type: "SlotBooked", Slot: "18:00", User: "Bình"})
		if !errors.Is(err, ErrConflict) || len(s.Load(day)) != 1 {
			t.Errorf("Ghi với version cũ: muốn ErrConflict và stream còn 1 sự kiện, nhận %v và %d", err, len(s.Load(day)))
		}
	})
	t.Run("50 người cùng đặt 19h, đúng một sự kiện được ghi", func(t *testing.T) {
		s := NewMemStore()
		var wg sync.WaitGroup
		errs := make(chan error, 50)
		for range 50 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				errs <- Book(s, day, "19:00", "khách")
			}()
		}
		wg.Wait()
		close(errs)
		ok := 0
		for err := range errs {
			if err == nil {
				ok++
			} else if !errors.Is(err, ErrTaken) && !errors.Is(err, ErrBusy) {
				t.Fatalf("Người thua phải nhận ErrTaken hoặc ErrBusy, nhận %v", err)
			}
		}
		if ok != 1 || count(s.Load(day), "19:00") != 1 {
			t.Errorf("Muốn 1 người đặt được và 1 sự kiện, nhận %d người, %d sự kiện", ok, count(s.Load(day), "19:00"))
		}
	})
	t.Run("xung đột vì khung khác thì đọc lại và vẫn đặt được", func(t *testing.T) {
		r := &racer{MemStore: NewMemStore(), n: 1, slot: "07:00"}
		if err := Book(r, day, "19:00", "An"); err != nil {
			t.Errorf("Người khác chỉ đặt 07:00, An vẫn phải đặt được 19:00, nhận %v", err)
		}
	})
	t.Run("xung đột vì đúng khung đó thì phải quyết định lại", func(t *testing.T) {
		r := &racer{MemStore: NewMemStore(), n: 1, slot: "19:00"}
		err := Book(r, day, "19:00", "An")
		if !errors.Is(err, ErrTaken) || count(r.Load(day), "19:00") != 1 {
			t.Errorf("19:00 vừa bị lấy: muốn ErrTaken và 1 lượt đặt, nhận %v và %d lượt. Đừng ghi lại quyết định cũ", err, count(r.Load(day), "19:00"))
		}
	})
	t.Run("xung đột hoài thì dừng sau 3 lần", func(t *testing.T) {
		r := &racer{MemStore: NewMemStore(), n: 100, slot: "07:00"}
		err := Book(r, day, "19:00", "An")
		if !errors.Is(err, ErrBusy) || r.appends != 3 {
			t.Errorf("Muốn ErrBusy sau đúng 3 lần ghi, nhận %v sau %d lần", err, r.appends)
		}
	})
	t.Run("khung đã hủy thì đặt lại được", func(t *testing.T) {
		s := NewMemStore()
		_ = s.Append(day, 0, Event{Type: "SlotBooked", Slot: "19:00", User: "An"})
		_ = s.Append(day, 1, Event{Type: "SlotCancelled", Slot: "19:00", User: "An"})
		if err := Book(s, day, "19:00", "Bình"); err != nil {
			t.Errorf("An đã hủy, Bình phải đặt được, nhận %v", err)
		}
	})
}
