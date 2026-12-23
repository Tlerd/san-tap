package exercise

import (
	"errors"
	"sync"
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

type bucket struct {
	tokens int
	last   time.Time
}

type Service struct {
	store  Store
	now    func() time.Time
	burst  int
	refill time.Duration

	mu      sync.Mutex
	buckets map[string]*bucket
}

func NewService(store Store, now func() time.Time, burst int, refill time.Duration) *Service {
	return &Service{store: store, now: now, burst: burst, refill: refill, buckets: map[string]*bucket{}}
}

func (s *Service) allow(userID string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := s.now()
	b, ok := s.buckets[userID]
	if !ok {
		b = &bucket{tokens: s.burst, last: now}
		s.buckets[userID] = b
	}
	n := int(now.Sub(b.last) / s.refill)
	b.tokens = min(s.burst, b.tokens+n)
	b.last = b.last.Add(time.Duration(n) * s.refill)
	if b.tokens == s.burst {
		b.last = now
	}
	if b.tokens == 0 {
		return false
	}
	b.tokens--
	return true
}

func (s *Service) Book(userID, key string, req Request) (Booking, error) {
	if userID == "" || key == "" || req.CourtID <= 0 || req.Start < 0 || req.Start >= req.End || req.End > 1440 {
		return Booking{}, ErrInvalid
	}
	if !s.allow(userID) {
		return Booking{}, ErrLimited
	}
	var out Booking
	scope := userID + "|" + key
	err := s.store.InTx(func(tx Tx) error {
		if rec, ok := tx.IdemGet(scope); ok {
			if rec.Req != req {
				return ErrKeyReuse
			}
			out = rec.Booking
			return nil
		}
		if tx.Overlaps(req.CourtID, req.Start, req.End) {
			return ErrTaken
		}
		b := Booking{UserID: userID, Request: req}
		id, err := tx.Insert(b)
		if err != nil {
			return err
		}
		b.ID = id
		if err := tx.AddOutbox(Event{ID: "booked:" + id, Type: "booked", Booking: b}); err != nil {
			return err
		}
		out = b
		return tx.IdemPut(scope, Record{Req: req, Booking: b})
	})
	if err != nil {
		return Booking{}, err
	}
	return out, nil
}

func (s *Service) Relay(send func(Event) error) error {
	for _, e := range s.store.Pending() {
		if err := send(e); err != nil {
			return err
		}
		if err := s.store.MarkSent(e.ID); err != nil {
			return err
		}
	}
	return nil
}
