package exercise

import (
	"errors"
	"testing"
	"time"
)

type fake struct {
	rows []Booking
	// before chạy ngay trước lần Insert, giả làm request sinh đôi chen vào.
	before func(*fake)
	err    error
}

func (f *fake) FindByKey(cust int, key string) (Booking, bool, error) {
	if f.err != nil {
		return Booking{}, false, f.err
	}
	for _, b := range f.rows {
		if b.CustomerID == cust && b.Key == key {
			return b, true, nil
		}
	}
	return Booking{}, false, nil
}

func (f *fake) Insert(b Booking) (Booking, error) {
	if f.before != nil {
		hook := f.before
		f.before = nil
		hook(f)
	}
	for _, o := range f.rows {
		if o.CourtID == b.CourtID && o.Start.Before(b.End) && o.End.After(b.Start) {
			return Booking{}, ErrTaken
		}
		if o.CustomerID == b.CustomerID && o.Key == b.Key {
			return Booking{}, ErrDuplicateKey
		}
	}
	b.ID = len(f.rows) + 1
	f.rows = append(f.rows, b)
	return b, nil
}

var start = time.Date(2027, 3, 2, 12, 0, 0, 0, time.UTC)
var req = Request{CourtID: 3, Start: start, End: start.Add(time.Hour)}

func svc(f *fake, price int) Service {
	return Service{Store: f, Quote: func(Request) (int, error) { return price, nil }}
}

func TestBook(t *testing.T) {
	t.Run("đơn mới được chèn với giá của server", func(t *testing.T) {
		f := &fake{}
		b, replayed, err := svc(f, 150).Book(7, "a", req)
		if err != nil || replayed || b.ID != 1 || b.Price != 150 || b.Status != "PENDING" {
			t.Errorf("Muốn đơn 1 giá 150 PENDING, nhận %+v replayed=%v lỗi %v", b, replayed, err)
		}
		if _, _, err := svc(f, 150).Book(7, "", req); !errors.Is(err, ErrNoKey) {
			t.Errorf("Khóa rỗng: muốn ErrNoKey, nhận %v", err)
		}
	})

	t.Run("gửi lại nhận đơn cũ, không kiểm luật hay tính giá lại", func(t *testing.T) {
		f := &fake{}
		svc(f, 150).Book(7, "a", req)
		later := Service{Store: f, Quote: func(Request) (int, error) { return 0, errors.New("giờ đã qua") }}
		vn := time.FixedZone("ICT", 7*3600)
		b, replayed, err := later.Book(7, "a", Request{3, req.Start.In(vn), req.End.In(vn)})
		if err != nil || !replayed || b.ID != 1 || b.Price != 150 || len(f.rows) != 1 {
			t.Errorf("Muốn lại đơn 1 giá 150, nhận %+v replayed=%v lỗi %v, %d dòng", b, replayed, err, len(f.rows))
		}
	})

	t.Run("cùng khóa mà khác đơn thì từ chối, khách khác thì không sao", func(t *testing.T) {
		f := &fake{}
		svc(f, 150).Book(7, "a", req)
		other := Request{4, req.Start, req.End}
		if _, _, err := svc(f, 150).Book(7, "a", other); !errors.Is(err, ErrKeyReused) {
			t.Errorf("Muốn ErrKeyReused, nhận %v", err)
		}
		if b, replayed, err := svc(f, 150).Book(8, "a", other); err != nil || replayed || b.CustomerID != 8 {
			t.Errorf("Khách 8 dùng cùng chuỗi khóa phải có đơn riêng, nhận %+v lỗi %v", b, err)
		}
	})

	t.Run("request sinh đôi chèn trước thì trả đơn của nó", func(t *testing.T) {
		f := &fake{before: func(f *fake) {
			f.rows = append(f.rows, Booking{ID: 9, CustomerID: 7, CourtID: 3, Start: req.Start, End: req.End, Key: "a"})
		}}
		b, replayed, err := svc(f, 150).Book(7, "a", req)
		if err != nil || !replayed || b.ID != 9 {
			t.Errorf("Muốn đơn 9 của chính mình, nhận %+v replayed=%v lỗi %v", b, replayed, err)
		}
	})

	t.Run("người khác chiếm giờ thì báo đã có người", func(t *testing.T) {
		f := &fake{rows: []Booking{{ID: 1, CustomerID: 99, CourtID: 3, Start: req.Start, End: req.End, Key: "z"}}}
		if _, _, err := svc(f, 150).Book(7, "a", req); !errors.Is(err, ErrTaken) {
			t.Errorf("Muốn ErrTaken, nhận %v", err)
		}
	})

	t.Run("lỗi database được trả lên, không chèn mù", func(t *testing.T) {
		down := errors.New("mất kết nối")
		f := &fake{err: down}
		if _, _, err := svc(f, 150).Book(7, "a", req); !errors.Is(err, down) || len(f.rows) != 0 {
			t.Errorf("Muốn lỗi mất kết nối và 0 dòng, nhận %v, %d dòng", err, len(f.rows))
		}
	})
}
