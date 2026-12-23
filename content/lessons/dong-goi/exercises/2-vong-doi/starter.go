package exercise

import (
	"errors"
	"time"
)

type Status string

const (
	Pending   Status = "PENDING"
	Confirmed Status = "CONFIRMED"
	Rejected  Status = "REJECTED"
	Cancelled Status = "CANCELLED"
)

var (
	ErrBadState  = errors.New("không đổi được ở trạng thái này")
	ErrCallOwner = errors.New("còn dưới 6 giờ, hãy gọi chủ sân")
)

type Booking struct {
	start   time.Time
	status  Status
	history []Status
}

func New(start time.Time) *Booking {
	return &Booking{start: start, status: Pending, history: []Status{Pending}}
}

func (b *Booking) Status() Status    { return b.status }
func (b *Booking) History() []Status { return b.history }

func (b *Booking) Confirm(now time.Time) error {
	b.status = Confirmed
	return nil
}

func (b *Booking) Reject(now time.Time) error {
	b.status = Rejected
	return nil
}

func (b *Booking) Cancel(now time.Time) error {
	b.status = Cancelled
	return nil
}
