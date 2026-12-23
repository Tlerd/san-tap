package exercise

import "fmt"

type Booking struct {
	Hours int
	Peak  bool
}

type Rule interface {
	Price(b Booking) int
}

type HoursError struct{ Hours int }

func (e *HoursError) Error() string { return fmt.Sprintf("số giờ không hợp lệ: %d", e.Hours) }

type Flat struct{ PerHour int }

func (f Flat) Price(b Booking) int { return 0 } // TODO

type ByTime struct{ Normal, Peak int }

func (t ByTime) Price(b Booking) int { return 0 } // TODO

type Discount struct {
	Base    Rule
	Percent int
}

func (d Discount) Price(b Booking) int { return 0 } // TODO

func Cheapest(b Booking, rules ...Rule) (int, bool) {
	return 0, false // TODO
}

func Check(b Booking) error {
	var bad *HoursError
	if b.Hours <= 0 {
		bad = &HoursError{Hours: b.Hours}
	}
	return bad
}
