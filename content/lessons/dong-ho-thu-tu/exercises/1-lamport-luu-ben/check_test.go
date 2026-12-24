package exercise

import (
	"errors"
	"maps"
	"runtime"
	"slices"
	"sync"
	"testing"
	"time"
)

type memDB struct {
	mu     sync.Mutex
	clocks map[int]uint64
	events []Event
	fail   error
}

func newDB() *memDB { return &memDB{clocks: map[int]uint64{}} }

func (d *memDB) InTx(fn func(Tx) error) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	tx := &memTx{clocks: maps.Clone(d.clocks), events: slices.Clone(d.events), fail: d.fail}
	if err := fn(tx); err != nil {
		return err
	}
	d.clocks, d.events = tx.clocks, tx.events
	return nil
}

type memTx struct {
	clocks map[int]uint64
	events []Event
	fail   error
}

func (t *memTx) Clock(id int) uint64 {
	v := t.clocks[id]
	runtime.Gosched()
	return v
}
func (t *memTx) SetClock(id int, v uint64) { t.clocks[id] = v }
func (t *memTx) Append(e Event) error {
	if t.fail != nil {
		return t.fail
	}
	t.events = append(t.events, e)
	return nil
}

func at(ms int) func() time.Time {
	return func() time.Time { return time.Date(2026, 1, 2, 19, 0, 0, 0, time.UTC).Add(time.Duration(ms) * time.Millisecond) }
}

func rec(t *testing.T, s *Service, id int, step string, received uint64) Event {
	t.Helper()
	e, err := s.Record(id, step, received)
	if err != nil {
		t.Fatalf("Ghi bước %q: muốn không lỗi, nhận %v", step, err)
	}
	return e
}

func TestLamport(t *testing.T) {
	t.Run("nhận số lớn hơn thì nhảy lên số đó cộng một", func(t *testing.T) {
		db := newDB()
		s := NewService("pay", db, at(0))
		if got := rec(t, s, 1, "trừ tiền", 7).Lamport; got != 8 {
			t.Errorf("Đang giữ 0, nhận 7: muốn 8, nhận %d. Bước phải đứng sau tin đã gây ra nó", got)
		}
		if got := rec(t, s, 1, "ghi chú", 2).Lamport; got != 9 {
			t.Errorf("Đang giữ 8, nhận 2: muốn 9, nhận %d. Số không bao giờ lùi", got)
		}
		if got := rec(t, s, 2, "trừ tiền", 0).Lamport; got != 1 {
			t.Errorf("Đơn khác chưa có bước nào: muốn 1, nhận %d. Mỗi đơn một bộ đếm", got)
		}
	})

	t.Run("restart service thì số vẫn tiếp tục", func(t *testing.T) {
		db := newDB()
		s := NewService("booking", db, at(0))
		rec(t, s, 1, "đặt", 0)
		rec(t, s, 1, "xác nhận", 0)
		s = NewService("booking", db, at(0))
		if got := rec(t, s, 1, "hủy", 0).Lamport; got != 3 {
			t.Errorf("Sau restart muốn 3, nhận %d. Bộ đếm phải đọc từ database, không giữ trong bộ nhớ", got)
		}
	})

	t.Run("Append lỗi thì trả lỗi và số không tăng", func(t *testing.T) {
		db := newDB()
		s := NewService("booking", db, at(0))
		rec(t, s, 1, "đặt", 0)
		db.fail = errors.New("đĩa đầy")
		if _, err := s.Record(1, "hủy", 0); err == nil {
			t.Fatalf("Append lỗi: muốn Record trả lỗi, nhận nil")
		}
		db.fail = nil
		if got := rec(t, s, 1, "hủy", 0).Lamport; got != 2 {
			t.Errorf("Lần lỗi phải rollback cả số đếm: muốn 2, nhận %d. Lưu số và Append trong cùng một InTx", got)
		}
	})

	t.Run("nhiều request cùng đơn không nhận trùng số", func(t *testing.T) {
		db := newDB()
		s := NewService("booking", db, at(0))
		var wg sync.WaitGroup
		for range 50 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				s.Record(1, "bước", 0)
			}()
		}
		wg.Wait()
		seen := map[uint64]bool{}
		for _, e := range db.events {
			seen[e.Lamport] = true
		}
		if len(seen) != 50 {
			t.Errorf("50 bước cùng đơn: muốn 50 số khác nhau, nhận %d. Đọc và lưu số trong cùng một InTx", len(seen))
		}
	})

	t.Run("đồng hồ máy thanh toán chậm mà lịch sử vẫn đúng nhân quả", func(t *testing.T) {
		booking := NewService("booking", newDB(), at(5200))
		pay := NewService("payment", newDB(), at(4300))
		cancel := rec(t, booking, 77, "hủy", 0)
		refund := rec(t, pay, 77, "hoàn tiền", cancel.Lamport)
		in := []Event{refund, cancel}
		got := History(in)
		if len(got) != 2 || got[0].Step != "hủy" {
			t.Errorf("Muốn hủy đứng trước hoàn tiền, nhận %v. Đừng xếp theo At", got)
		}
		if in[0].Step != "hoàn tiền" {
			t.Errorf("History phải trả bản sao, không xếp lại slice của người gọi")
		}
	})

	t.Run("bằng số thì xếp theo tên service", func(t *testing.T) {
		got := History([]Event{
			{Service: "payment", Step: "b", Lamport: 3, At: at(0)()},
			{Service: "notify", Step: "a", Lamport: 3, At: at(9)()},
			{Service: "payment", Step: "c", Lamport: 2, At: at(20)()},
		})
		if len(got) != 3 || got[0].Step != "c" || got[1].Step != "a" || got[2].Step != "b" {
			t.Errorf("Muốn thứ tự c, a, b (số trước, rồi tên service), nhận %v", got)
		}
	})
}
