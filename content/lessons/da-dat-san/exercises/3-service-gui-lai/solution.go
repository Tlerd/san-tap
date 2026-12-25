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

func replay(old Booking, req Request) (Booking, bool, error) {
	if old.CourtID != req.CourtID || !old.Start.Equal(req.Start) || !old.End.Equal(req.End) {
		return Booking{}, false, ErrKeyReused
	}
	return old, true, nil
}

func (s Service) Book(cust int, key string, req Request) (Booking, bool, error) {
	if key == "" {
		return Booking{}, false, ErrNoKey
	}
	old, found, err := s.Store.FindByKey(cust, key)
	if err != nil {
		return Booking{}, false, err
	}
	if found {
		return replay(old, req)
	}
	price, err := s.Quote(req)
	if err != nil {
		return Booking{}, false, err
	}
	b, err := s.Store.Insert(Booking{CustomerID: cust, CourtID: req.CourtID, Start: req.Start, End: req.End, Price: price, Status: "PENDING", Key: key})
	if errors.Is(err, ErrTaken) || errors.Is(err, ErrDuplicateKey) {
		if old, found, ferr := s.Store.FindByKey(cust, key); ferr == nil && found {
			return replay(old, req)
		}
	}
	if err != nil {
		return Booking{}, false, err
	}
	return b, false, nil
}
