package exercise

import (
	"errors"
	"time"
)

var ErrTooLarge = errors.New("yêu cầu lớn hơn cả trần")

type WaitError struct{ Wait time.Duration }

func (e *WaitError) Error() string { return "hết hạn mức, thử lại sau " + e.Wait.String() }

type Budget struct {
	used int
	max  int
}

type Reservation struct{}

// Bản này đếm một bộ chung, không nạp lại, không quyết toán.
func New(global, perCustomer int, now func() time.Time) *Budget {
	return &Budget{max: global}
}

func (b *Budget) Reserve(customer string, n int) (*Reservation, error) {
	if b.used+n > b.max {
		return nil, &WaitError{Wait: time.Minute}
	}
	b.used += n
	return &Reservation{}, nil
}

func (r *Reservation) Settle(used int) {}
