package exercise

import (
	"errors"
	"slices"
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
func (b *Booking) History() []Status { return slices.Clone(b.history) }

func (b *Booking) move(now time.Time, to Status) error {
	if !now.Before(b.start) {
		return ErrBadState
	}
	b.status = to
	b.history = append(b.history, to)
	return nil
}

func (b *Booking) Confirm(now time.Time) error {
	if b.status != Pending {
		return ErrBadState
	}
	return b.move(now, Confirmed)
}

func (b *Booking) Reject(now time.Time) error {
	if b.status != Pending {
		return ErrBadState
	}
	return b.move(now, Rejected)
}

func (b *Booking) Cancel(now time.Time) error {
	switch b.status {
	case Pending:
	case Confirmed:
		if now.Before(b.start) && b.start.Sub(now) < 6*time.Hour {
			return ErrCallOwner
		}
	default:
		return ErrBadState
	}
	return b.move(now, Cancelled)
}
