package exercise

import (
	"errors"
	"time"
)

var (
	ErrInvalid  = errors.New("dữ liệu đặt sân không hợp lệ")
	ErrTaken    = errors.New("khung giờ này vừa có người đặt")
	ErrKeyReuse = errors.New("idempotency key đã dùng cho nội dung khác")
	ErrLimited  = errors.New("bấm quá nhanh, thử lại sau")
)

// Request dùng số phút từ 00:00. 19:00 là 1140.
type Request struct {
	CourtID    int
	Start, End int
}

type Booking struct {
	ID     string
	UserID string
	Request
}

type Record struct {
	Req     Request
	Booking Booking
}

type Event struct {
	ID, Type string
	Booking  Booking
}

type Tx interface {
	IdemGet(scope string) (Record, bool)
	IdemPut(scope string, rec Record) error
	Overlaps(courtID, start, end int) bool
	Insert(b Booking) (id string, err error)
	AddOutbox(e Event) error
}

type Store interface {
	InTx(fn func(Tx) error) error
	Pending() []Event
	MarkSent(eventID string) error
}

type Service struct {
	store  Store
	now    func() time.Time
	burst  int
	refill time.Duration
}

func NewService(store Store, now func() time.Time, burst int, refill time.Duration) *Service {
	return &Service{store: store, now: now, burst: burst, refill: refill}
}

func (s *Service) Book(userID, key string, req Request) (Booking, error) {
	// TODO: theo 5 bước trong đề
	b := Booking{UserID: userID, Request: req}
	err := s.store.InTx(func(tx Tx) error {
		id, err := tx.Insert(b)
		b.ID = id
		return err
	})
	return b, err
}

func (s *Service) Relay(send func(Event) error) error {
	// TODO: bước 6
	return nil
}
