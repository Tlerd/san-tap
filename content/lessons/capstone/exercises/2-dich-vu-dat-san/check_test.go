package exercise

import (
	"errors"
	"fmt"
	"maps"
	"slices"
	"sync"
	"testing"
	"time"
)

var errBoom = errors.New("database lỗi")

type data struct {
	bookings []Booking
	outbox   []Event
	idem     map[string]Record
}

func (d data) clone() data {
	m := maps.Clone(d.idem)
	if m == nil {
		m = map[string]Record{}
	}
	return data{slices.Clone(d.bookings), slices.Clone(d.outbox), m}
}

type memStore struct {
	mu         sync.Mutex
	d          data
	sent       map[string]bool
	txs        int
	failOutbox bool
	failMark   bool
}

type memTx struct {
	s *memStore
	d *data
}

func (s *memStore) InTx(fn func(Tx) error) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.txs++
	work := s.d.clone()
	if err := fn(&memTx{s, &work}); err != nil {
		return err
	}
	s.d = work
	return nil
}

func (s *memStore) Pending() []Event {
	s.mu.Lock()
	defer s.mu.Unlock()
	var out []Event
	for _, e := range s.d.outbox {
		if !s.sent[e.ID] {
			out = append(out, e)
		}
	}
	return out
}

func (s *memStore) MarkSent(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.failMark {
		return errBoom
	}
	if s.sent == nil {
		s.sent = map[string]bool{}
	}
	s.sent[id] = true
	return nil
}

func (t *memTx) IdemGet(k string) (Record, bool) { r, ok := t.d.idem[k]; return r, ok }
func (t *memTx) IdemPut(k string, r Record) error { t.d.idem[k] = r; return nil }
func (t *memTx) Overlaps(c, start, end int) bool {
	return slices.ContainsFunc(t.d.bookings, func(b Booking) bool {
		return b.CourtID == c && b.Start < end && start < b.End
	})
}
func (t *memTx) Insert(b Booking) (string, error) {
	b.ID = fmt.Sprintf("b%d", len(t.d.bookings)+1)
	t.d.bookings = append(t.d.bookings, b)
	return b.ID, nil
}
func (t *memTx) AddOutbox(e Event) error {
	if t.s.failOutbox {
		return errBoom
	}
	t.d.outbox = append(t.d.outbox, e)
	return nil
}

type clock struct{ t time.Time }

func (c *clock) now() time.Time { return c.t }

func setup() (*Service, *memStore, *clock) {
	s, c := &memStore{}, &clock{t: time.Date(2026, 1, 1, 19, 0, 0, 0, time.UTC)}
	return NewService(s, c.now, 3, 10*time.Second), s, c
}

var evening = Request{CourtID: 3, Start: 1140, End: 1200}

func TestService(t *testing.T) {
	t.Run("bước 1 dữ liệu vô lý bị từ chối", func(t *testing.T) {
		svc, st, _ := setup()
		bad := []struct {
			u, k string
			r    Request
		}{{"", "k", evening}, {"u", "", evening}, {"u", "k", Request{0, 1140, 1200}}, {"u", "k", Request{3, 1200, 1200}}, {"u", "k", Request{3, -30, 60}}, {"u", "k", Request{3, 1400, 1500}}}
		for _, c := range bad {
			if _, err := svc.Book(c.u, c.k, c.r); !errors.Is(err, ErrInvalid) {
				t.Errorf("Book(%q, %q, %+v) muốn ErrInvalid, nhận %v", c.u, c.k, c.r, err)
			}
		}
		if len(st.d.bookings) != 0 {
			t.Errorf("Dữ liệu sai mà vẫn ghi %d booking", len(st.d.bookings))
		}
	})
	t.Run("bước 2 một transaction và không trùng giờ", func(t *testing.T) {
		svc, st, _ := setup()
		if _, err := svc.Book("an", "k1", evening); err != nil {
			t.Fatalf("Đặt đầu tiên muốn thành công, nhận %v", err)
		}
		if st.txs != 1 {
			t.Errorf("Muốn đúng 1 InTx cho một lần đặt, nhận %d. Kiểm tra và ghi phải cùng transaction", st.txs)
		}
		if _, err := svc.Book("binh", "k2", Request{3, 1170, 1230}); !errors.Is(err, ErrTaken) {
			t.Errorf("Trùng một phần muốn ErrTaken, nhận %v", err)
		}
		if _, err := svc.Book("binh", "k3", Request{3, 1200, 1260}); err != nil {
			t.Errorf("Khung liền kề muốn đặt được, nhận %v", err)
		}
	})
	t.Run("bước 2 ba mươi người cùng đặt chỉ một người được", func(t *testing.T) {
		svc, st, _ := setup()
		var wg sync.WaitGroup
		for i := range 30 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				_, _ = svc.Book(fmt.Sprint("u", i), "k", evening)
			}()
		}
		wg.Wait()
		if len(st.d.bookings) != 1 {
			t.Errorf("Muốn đúng 1 booking, nhận %d", len(st.d.bookings))
		}
	})
	t.Run("bước 3 outbox cùng sống cùng mất với booking", func(t *testing.T) {
		svc, st, _ := setup()
		st.failOutbox = true
		if _, err := svc.Book("an", "k1", evening); !errors.Is(err, errBoom) {
			t.Fatalf("Ghi outbox lỗi thì Book phải trả lỗi, nhận %v", err)
		}
		if len(st.d.bookings) != 0 || len(st.d.idem) != 0 {
			t.Fatal("Outbox lỗi mà booking hoặc khóa vẫn còn: chúng phải nằm chung một transaction")
		}
		st.failOutbox = false
		b, err := svc.Book("an", "k1", evening)
		if err != nil || len(st.d.outbox) != 1 || st.d.outbox[0].ID != "booked:"+b.ID || st.d.outbox[0].Type != "booked" {
			t.Errorf("Thử lại muốn một event booked:%s, nhận %+v, lỗi %v", b.ID, st.d.outbox, err)
		}
	})
	t.Run("bước 4 gửi lại cùng khóa nhận kết quả cũ", func(t *testing.T) {
		svc, st, _ := setup()
		first, _ := svc.Book("an", "k1", evening)
		again, err := svc.Book("an", "k1", evening)
		if err != nil || again != first || first.ID == "" {
			t.Errorf("Muốn trả lại đúng booking %+v, nhận %+v, lỗi %v", first, again, err)
		}
		if len(st.d.bookings) != 1 || len(st.d.outbox) != 1 {
			t.Errorf("Gửi lại không được ghi thêm: %d booking, %d event", len(st.d.bookings), len(st.d.outbox))
		}
	})
	t.Run("bước 4 khóa thuộc về từng người và từng nội dung", func(t *testing.T) {
		svc, _, _ := setup()
		_, _ = svc.Book("an", "k1", evening)
		if _, err := svc.Book("an", "k1", Request{3, 1200, 1260}); !errors.Is(err, ErrKeyReuse) {
			t.Errorf("Cùng khóa, nội dung khác muốn ErrKeyReuse, nhận %v", err)
		}
		if _, err := svc.Book("binh", "k1", evening); !errors.Is(err, ErrTaken) {
			t.Errorf("Người khác dùng cùng chuỗi khóa không được thấy đơn của An, muốn ErrTaken, nhận %v", err)
		}
	})
	t.Run("bước 5 token bucket theo từng người", func(t *testing.T) {
		svc, st, c := setup()
		slot := func(i int) Request { return Request{3, i * 60, i*60 + 60} }
		n := 0
		book := func(user string) error {
			n++
			_, err := svc.Book(user, fmt.Sprint("k", n), slot(n))
			return err
		}
		for range 3 {
			if err := book("an"); err != nil {
				t.Fatalf("3 lần đầu muốn được, nhận %v", err)
			}
		}
		before := st.txs
		if err := book("an"); !errors.Is(err, ErrLimited) {
			t.Fatalf("Lần thứ 4 muốn ErrLimited, nhận %v", err)
		}
		if st.txs != before {
			t.Error("Request bị giới hạn không được mở transaction")
		}
		if err := book("binh"); err != nil {
			t.Errorf("Bình có bucket riêng, muốn được, nhận %v", err)
		}
		c.t = c.t.Add(10 * time.Second)
		if err := book("an"); err != nil {
			t.Errorf("Sau 10s muốn có 1 token, nhận %v", err)
		}
		if err := book("an"); !errors.Is(err, ErrLimited) {
			t.Errorf("Chỉ hồi 1 token, muốn ErrLimited, nhận %v", err)
		}
		c.t = c.t.Add(time.Hour)
		ok := 0
		for range 6 {
			if book("an") == nil {
				ok++
			}
		}
		if ok != 3 {
			t.Errorf("Nghỉ lâu vẫn chỉ chứa tối đa 3 token, nhận %d lần được", ok)
		}
	})
	t.Run("bước 6 relay không làm mất tin", func(t *testing.T) {
		svc, st, _ := setup()
		_, _ = svc.Book("an", "k1", evening)
		_, _ = svc.Book("binh", "k2", Request{3, 1200, 1260})
		var got []string
		down := func(Event) error { return errBoom }
		up := func(e Event) error { got = append(got, e.ID); return nil }
		if err := svc.Relay(down); !errors.Is(err, errBoom) {
			t.Errorf("Gửi lỗi muốn trả lỗi, nhận %v", err)
		}
		if len(st.Pending()) != 2 {
			t.Fatalf("Gửi lỗi thì 2 event phải còn chờ, còn %d", len(st.Pending()))
		}
		st.failMark = true
		if err := svc.Relay(up); !errors.Is(err, errBoom) {
			t.Errorf("MarkSent lỗi muốn trả lỗi, nhận %v", err)
		}
		st.failMark = false
		if err := svc.Relay(up); err != nil || len(st.Pending()) != 0 {
			t.Errorf("Lần cuối muốn gửi hết, nhận lỗi %v, còn %d", err, len(st.Pending()))
		}
		if len(got) != 3 || got[0] != got[1] {
			t.Errorf("Muốn event đầu được gửi lại cùng ID sau khi MarkSent lỗi (at-least-once), nhận %v", got)
		}
	})
}
