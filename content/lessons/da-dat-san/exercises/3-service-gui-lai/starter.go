package exercise

import (
	"errors"
	"time"
)

var (
	ErrNoKey        = errors.New("thiếu Idempotency-Key")
	ErrKeyReused    = errors.New("khóa đã dùng cho đơn khác")
	ErrTaken        = errors.New("giờ đã có người")
	ErrDuplicateKey = errors.New("khóa đã tồn tại")
)

type Request struct {
	CourtID    int
	Start, End time.Time
}

type Booking struct {
	ID, CustomerID, CourtID, Price int
	Start, End                     time.Time
	Status, Key                    string
}

type Store interface {
	FindByKey(customerID int, key string) (Booking, bool, error)
	Insert(b Booking) (Booking, error)
}

type Service struct {
	Store Store
	Quote func(Request) (int, error)
}

// Book đang tính giá và chèn mà không nhìn khóa.
func (s Service) Book(cust int, key string, req Request) (Booking, bool, error) {
	price, err := s.Quote(req)
	if err != nil {
		return Booking{}, false, err
	}
	b, err := s.Store.Insert(Booking{CustomerID: cust, CourtID: req.CourtID, Start: req.Start, End: req.End, Price: price, Status: "PENDING", Key: key})
	return b, false, err
}

