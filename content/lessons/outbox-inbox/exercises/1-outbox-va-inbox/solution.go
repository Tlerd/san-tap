package exercise

import (
	"errors"
	"fmt"
	"maps"
	"slices"
	"sync"
)

// ---- Database giả, không cần sửa ----

var ErrCrash = errors.New("ghi thất bại")

type Msg struct {
	ID       string
	Customer int
	Sent     bool
}

type state struct {
	status map[int]string
	outbox []Msg
	inbox  map[string]bool
	points map[int]int
}

type DB struct {
	mu   sync.Mutex
	s    state
	Fail map[string]bool // tên thao tác ghi sẽ lỗi
}

func NewDB() *DB {
	return &DB{s: state{status: map[int]string{}, inbox: map[string]bool{}, points: map[int]int{}}, Fail: map[string]bool{}}
}

type Tx struct {
	db *DB
	s  state
}

// Tx chạy fn trên một bản sao. fn trả nil thì commit, ngược lại rollback.
func (db *DB) Tx(fn func(*Tx) error) error {
	db.mu.Lock()
	defer db.mu.Unlock()
	tx := &Tx{db: db, s: state{maps.Clone(db.s.status), slices.Clone(db.s.outbox), maps.Clone(db.s.inbox), maps.Clone(db.s.points)}}
	if err := fn(tx); err != nil {
		return err
	}
	db.s = tx.s
	return nil
}

func (tx *Tx) write(op string) error {
	if tx.db.Fail[op] {
		return fmt.Errorf("%s: %w", op, ErrCrash)
	}
	return nil
}

func (tx *Tx) Status(booking int) string { return tx.s.status[booking] }

func (tx *Tx) SetStatus(booking int, v string) error {
	if err := tx.write("status"); err != nil {
		return err
	}
	tx.s.status[booking] = v
	return nil
}

func (tx *Tx) AddOutbox(booking, customer int) error {
	if err := tx.write("outbox"); err != nil {
		return err
	}
	tx.s.outbox = append(tx.s.outbox, Msg{ID: fmt.Sprintf("confirmed-%d-%d", booking, len(tx.s.outbox)), Customer: customer})
	return nil
}

func (tx *Tx) Unsent() []Msg {
	var out []Msg
	for _, m := range tx.s.outbox {
		if !m.Sent {
			out = append(out, m)
		}
	}
	return out
}

func (tx *Tx) MarkSent(id string) error {
	if err := tx.write("marksent"); err != nil {
		return err
	}
	for i := range tx.s.outbox {
		if tx.s.outbox[i].ID == id {
			tx.s.outbox[i].Sent = true
		}
	}
	return nil
}

func (tx *Tx) InInbox(id string) bool { return tx.s.inbox[id] }

func (tx *Tx) AddInbox(id string) error {
	if err := tx.write("inbox"); err != nil {
		return err
	}
	tx.s.inbox[id] = true
	return nil
}

func (tx *Tx) Points(customer int) int { return tx.s.points[customer] }

func (tx *Tx) AddPoints(customer, n int) error {
	if err := tx.write("points"); err != nil {
		return err
	}
	tx.s.points[customer] += n
	return nil
}

// ---- Phần của bạn ----

func Confirm(db *DB, booking, customer int) error {
	return db.Tx(func(tx *Tx) error {
		if tx.Status(booking) == "confirmed" {
			return nil
		}
		if err := tx.SetStatus(booking, "confirmed"); err != nil {
			return err
		}
		return tx.AddOutbox(booking, customer)
	})
}

func Relay(db *DB, publish func(Msg) error) error {
	var pending []Msg
	_ = db.Tx(func(tx *Tx) error { pending = tx.Unsent(); return nil })
	for _, m := range pending {
		if err := publish(m); err != nil {
			return err
		}
		if err := db.Tx(func(tx *Tx) error { return tx.MarkSent(m.ID) }); err != nil {
			return err
		}
	}
	return nil
}

func Consume(db *DB, msg Msg) error {
	return db.Tx(func(tx *Tx) error {
		if tx.InInbox(msg.ID) {
			return nil
		}
		if err := tx.AddPoints(msg.Customer, 10); err != nil {
			return err
		}
		return tx.AddInbox(msg.ID)
	})
}
