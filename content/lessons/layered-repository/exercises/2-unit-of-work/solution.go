package exercise

import (
	"errors"
	"fmt"
	"maps"
	"slices"
)

var (
	ErrNotFound       = errors.New("không tìm thấy booking")
	ErrNotCancellable = errors.New("booking này không hủy được")
	ErrConflict       = errors.New("booking vừa được người khác sửa")
)

type Booking struct {
	ID      int
	Status  string
	Version int
}

// --- Phần cho sẵn: đừng sửa. ---

type Store struct {
	Bookings map[int]Booking
	Held     map[int]bool // khung giờ đang bị giữ theo mã booking
	Audit    []string
	FailOn   string // "save", "free", "audit" hoặc "commit" để giả lỗi
	Open     int    // số transaction chưa đóng
	Commits  int
}

type Tx struct {
	s    *Store
	data Store
	done bool
}

func (s *Store) Begin() *Tx {
	s.Open++
	return &Tx{s: s, data: Store{Bookings: maps.Clone(s.Bookings), Held: maps.Clone(s.Held), Audit: slices.Clone(s.Audit)}}
}

func (t *Tx) fail(step string) error {
	if t.s.FailOn == step {
		return fmt.Errorf("giả lỗi ở bước %s", step)
	}
	return nil
}

func (t *Tx) Booking(id int) (Booking, bool) {
	b, ok := t.data.Bookings[id]
	return b, ok
}

func (t *Tx) Save(b Booking) error {
	if err := t.fail("save"); err != nil {
		return err
	}
	t.data.Bookings[b.ID] = b
	return nil
}

func (t *Tx) FreeSlot(id int) error {
	if err := t.fail("free"); err != nil {
		return err
	}
	delete(t.data.Held, id)
	return nil
}

func (t *Tx) AddAudit(line string) error {
	if err := t.fail("audit"); err != nil {
		return err
	}
	t.data.Audit = append(t.data.Audit, line)
	return nil
}

func (t *Tx) Commit() error {
	if t.done {
		return errors.New("transaction đã đóng")
	}
	if err := t.fail("commit"); err != nil {
		return err
	}
	t.done = true
	t.s.Open--
	t.s.Commits++
	t.s.Bookings, t.s.Held, t.s.Audit = t.data.Bookings, t.data.Held, t.data.Audit
	return nil
}

func (t *Tx) Rollback() {
	if t.done {
		return
	}
	t.done = true
	t.s.Open--
}

// --- Phần của bạn. ---

func WithTx(s *Store, fn func(tx *Tx) error) error {
	tx := s.Begin()
	defer tx.Rollback()
	if err := fn(tx); err != nil {
		return err
	}
	return tx.Commit()
}

func CancelBooking(s *Store, id, seenVersion int) error {
	return WithTx(s, func(tx *Tx) error {
		b, ok := tx.Booking(id)
		if !ok {
			return ErrNotFound
		}
		if b.Status != "CONFIRMED" {
			return ErrNotCancellable
		}
		if b.Version != seenVersion {
			return ErrConflict
		}
		b.Status, b.Version = "CANCELLED", b.Version+1
		if err := tx.Save(b); err != nil {
			return err
		}
		if err := tx.FreeSlot(id); err != nil {
			return err
		}
		return tx.AddAudit(fmt.Sprintf("cancel %d", id))
	})
}
