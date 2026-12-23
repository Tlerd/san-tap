package exercise

import "errors"

var ErrInvalid = errors.New("booking không hợp lệ")

type Booking struct {
	Name     string
	CourtNo  int
	From, To int
}

func NewBooking(customer string, court, start, end int) (*Booking, error) {
	return &Booking{Name: customer, CourtNo: court, From: start, To: end}, nil
}

func (b Booking) Customer() string { return b.Name }
func (b Booking) Court() int       { return b.CourtNo }
func (b Booking) Start() int       { return b.From }
func (b Booking) End() int         { return b.To }

// Reschedule đổi giờ. Đổi thất bại thì đơn phải giữ nguyên.
func (b Booking) Reschedule(start, end int) error {
	b.From, b.To = start, end
	return nil
}
