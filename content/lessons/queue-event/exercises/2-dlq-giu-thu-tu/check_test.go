package exercise

import (
	"errors"
	"fmt"
	"slices"
	"testing"
)

var errIO = errors.New("kho ghi bị lỗi")

type dlq struct {
	items    []Message
	failAdd  int
	onRemove func()
}

func (d *dlq) Add(m Message) error {
	if d.failAdd > 0 {
		d.failAdd--
		return errIO
	}
	d.items = append(d.items, m)
	return nil
}

func (d *dlq) List(key string) ([]Message, error) {
	var out []Message
	for _, m := range d.items {
		if m.Key == key {
			out = append(out, m)
		}
	}
	return out, nil
}

func (d *dlq) Remove(id string) error {
	d.items = slices.DeleteFunc(d.items, func(m Message) bool { return m.ID == id })
	if f := d.onRemove; f != nil {
		d.onRemove = nil
		f()
	}
	return nil
}

func (d *dlq) ids() string {
	s := ""
	for _, m := range d.items {
		s += m.ID + " "
	}
	return s
}

type parked struct {
	keys     map[string]bool
	failPark int
}

func (p *parked) Park(k string) error {
	if p.failPark > 0 {
		p.failPark--
		return errIO
	}
	p.keys[k] = true
	return nil
}
func (p *parked) IsParked(k string) (bool, error) { return p.keys[k], nil }
func (p *parked) Unpark(k string) error           { delete(p.keys, k); return nil }

type world struct {
	c       *Consumer
	d       *dlq
	p       *parked
	applied string
	calls   int
	fail    map[string][]error // lỗi lần lượt của từng tin
}

func setup() *world {
	w := &world{d: &dlq{}, p: &parked{keys: map[string]bool{}}, fail: map[string][]error{}}
	w.c = &Consumer{DLQ: w.d, Parked: w.p, MaxAttempts: 3, Apply: func(m Message) error {
		w.calls++
		if errs := w.fail[m.ID]; len(errs) > 0 {
			w.fail[m.ID] = errs[1:]
			return errs[0]
		}
		w.applied += m.ID + " "
		return nil
	}}
	return w
}

var (
	transient = fmt.Errorf("database: %w", ErrTransient)
	bad       = errors.New("số tiền sai định dạng")
)

func msg(id, key string) Message { return Message{ID: id, Key: key} }

func TestConsumer(t *testing.T) {
	t.Run("lỗi tạm thời được thử lại rồi thành công", func(t *testing.T) {
		w := setup()
		w.fail["m1"] = []error{transient, transient}
		if err := w.c.Handle(msg("m1", "don-1")); err != nil || w.applied != "m1 " || w.calls != 3 || w.d.ids() != "" {
			t.Fatalf("Lỗi tạm 2 lần rồi được: muốn áp dụng m1 ở lần gọi thứ 3, nhận lỗi %v, gọi %d lần, DLQ %q", err, w.calls, w.d.ids())
		}
	})
	t.Run("tin độc vào DLQ ngay và không chặn đơn khác", func(t *testing.T) {
		w := setup()
		w.fail["m1"] = []error{bad, bad, bad, bad}
		if err := w.c.Handle(msg("m1", "don-1")); err != nil {
			t.Fatalf("Đã cất vào DLQ thì trả nil để commit, nhận %v", err)
		}
		if w.calls != 1 || w.d.ids() != "m1 " || !w.p.keys["don-1"] {
			t.Fatalf("Lỗi vĩnh viễn: gọi 1 lần, DLQ có m1, treo don-1. Nhận gọi %d, DLQ %q, treo %v", w.calls, w.d.ids(), w.p.keys)
		}
		if err := w.c.Handle(msg("m2", "don-2")); err != nil || w.applied != "m2 " {
			t.Fatalf("Đơn khác phải chạy bình thường, nhận lỗi %v, đã áp dụng %q", err, w.applied)
		}
	})
	t.Run("lỗi tạm thời quá số lần thì vào DLQ, tin sau cùng key xếp sau", func(t *testing.T) {
		w := setup()
		w.fail["paid"] = []error{transient, transient, transient, transient}
		w.c.Handle(msg("paid", "don-1"))
		if w.calls != 3 {
			t.Fatalf("MaxAttempts = 3 là tổng số lần gọi, nhận %d", w.calls)
		}
		if err := w.c.Handle(msg("refunded", "don-1")); err != nil || w.applied != "" || w.d.ids() != "paid refunded " {
			t.Fatalf("Hoàn tiền không được chạy trước trả tiền: muốn DLQ \"paid refunded \", nhận %q, đã áp dụng %q, lỗi %v", w.d.ids(), w.applied, err)
		}
	})
	t.Run("ghi DLQ lỗi thì giao lại và không mất tin", func(t *testing.T) {
		w := setup()
		w.fail["m1"] = []error{bad, bad}
		w.d.failAdd = 1
		if err := w.c.Handle(msg("m1", "don-1")); err == nil {
			t.Fatal("DLQ chưa ghi được mà trả nil thì offset được commit và tin mất")
		}
		if err := w.c.Handle(msg("m1", "don-1")); err != nil || w.d.ids() != "m1 " || w.applied != "" {
			t.Fatalf("Giao lại: muốn DLQ đúng một m1 và không áp dụng, nhận DLQ %q, áp dụng %q, lỗi %v", w.d.ids(), w.applied, err)
		}
		w.c.Handle(msg("m1", "don-1"))
		if w.d.ids() != "m1 " {
			t.Fatalf("Giao lại lần nữa không được tạo bản trùng, DLQ %q", w.d.ids())
		}
	})
	t.Run("treo key lỗi thì giao lại không được vừa áp dụng vừa nằm trong DLQ", func(t *testing.T) {
		w := setup()
		w.fail["m1"] = []error{transient, transient, transient}
		w.p.failPark = 1
		if err := w.c.Handle(msg("m1", "don-1")); err == nil {
			t.Fatal("Chưa treo được key mà trả nil thì tin sau của key này sẽ chạy trước")
		}
		if err := w.c.Handle(msg("m1", "don-1")); err != nil {
			t.Fatalf("Lần giao lại phải thành công, nhận %v", err)
		}
		applied, shelved := w.applied == "m1 ", w.d.ids() == "m1 "
		if applied == shelved {
			t.Fatalf("m1 phải nằm ở đúng một nơi: đã áp dụng %q, DLQ %q. Ghi khóa treo trước, hoặc kiểm tra DLQ trước khi Apply", w.applied, w.d.ids())
		}
	})
	t.Run("redrive theo thứ tự, lỗi thì dừng và vẫn treo", func(t *testing.T) {
		w := setup()
		w.fail["a"] = []error{bad}
		w.c.Handle(msg("a", "don-1"))
		w.c.Handle(msg("b", "don-1"))
		w.fail["a"] = []error{bad}
		if err := w.c.Redrive("don-1"); err == nil || w.applied != "" || w.d.ids() != "a b " || !w.p.keys["don-1"] {
			t.Fatalf("a vẫn lỗi: phải dừng, giữ a b, vẫn treo. Nhận lỗi %v, DLQ %q, áp dụng %q", err, w.d.ids(), w.applied)
		}
		if err := w.c.Redrive("don-1"); err != nil || w.applied != "a b " || w.d.ids() != "" || w.p.keys["don-1"] {
			t.Fatalf("Sửa xong: muốn áp dụng \"a b \" rồi bỏ treo, nhận %q, DLQ %q, lỗi %v", w.applied, w.d.ids(), err)
		}
	})
	t.Run("tin mới tới trong lúc redrive cũng được làm trước khi bỏ treo", func(t *testing.T) {
		w := setup()
		w.fail["a"] = []error{bad}
		w.c.Handle(msg("a", "don-1"))
		w.d.onRemove = func() { w.d.items = append(w.d.items, msg("c", "don-1")) }
		if err := w.c.Redrive("don-1"); err != nil || w.applied != "a c " || w.d.ids() != "" || w.p.keys["don-1"] {
			t.Fatalf("Bỏ treo khi DLQ còn tin là bỏ rơi nó: đã áp dụng %q, DLQ còn %q, lỗi %v", w.applied, w.d.ids(), err)
		}
	})
}
