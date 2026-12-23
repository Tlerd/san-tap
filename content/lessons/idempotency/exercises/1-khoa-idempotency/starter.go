package exercise

import (
	"errors"
	"sync"
	"time"
)

var ErrDeclined = errors.New("thẻ bị từ chối")

type Request struct {
	BookingID int
	Amount    int
}

type Reply struct {
	Status int
	Body   string
}

type Service struct {
	charge func(key string, amount int) error
	now    func() time.Time
	ttl    time.Duration
	mu     sync.Mutex
}

func NewService(charge func(string, int) error, now func() time.Time, ttl time.Duration) *Service {
	return &Service{charge: charge, now: now, ttl: ttl}
}

func (s *Service) Pay(customer int, key string, req Request) Reply {
	if err := s.charge(key, req.Amount); err != nil {
		return Reply{402, "declined"}
	}
	return Reply{201, "paid"}
}
