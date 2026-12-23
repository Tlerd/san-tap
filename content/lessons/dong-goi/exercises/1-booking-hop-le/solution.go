package exercise

import (
	"errors"
	"fmt"
	"strings"
)

var ErrInvalid = errors.New("booking không hợp lệ")

const (
	opensAt  = 5 * 60
	closesAt = 23 * 60
)

type Booking struct {
	customer   string
	court      int
	start, end int
}

func checkTime(start, end int) error {
	switch {
	case start%30 != 0 || end%30 != 0:
		return fmt.Errorf("giờ phải theo bước 30 phút: %w", ErrInvalid)
	case end-start < 60:
		return fmt.Errorf("phải dài ít nhất 60 phút: %w", ErrInvalid)
	case start < opensAt || end > closesAt:
		return fmt.Errorf("ngoài giờ mở cửa: %w", ErrInvalid)
	}
	return nil
}

func NewBooking(customer string, court, start, end int) (*Booking, error) {
	if strings.TrimSpace(customer) == "" || court <= 0 {
		return nil, fmt.Errorf("thiếu tên khách hoặc số sân: %w", ErrInvalid)
	}
	if err := checkTime(start, end); err != nil {
		return nil, err
	}
	return &Booking{customer: customer, court: court, start: start, end: end}, nil
}

func (b *Booking) Customer() string { return b.customer }
func (b *Booking) Court() int       { return b.court }
func (b *Booking) Start() int       { return b.start }
func (b *Booking) End() int         { return b.end }

// Reschedule đổi giờ. Đổi thất bại thì đơn phải giữ nguyên.
func (b *Booking) Reschedule(start, end int) error {
	if err := checkTime(start, end); err != nil {
		return err
	}
	b.start, b.end = start, end
	return nil
}
