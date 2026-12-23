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

func (f Flat) Price(b Booking) int { return b.Hours * f.PerHour }

type ByTime struct{ Normal, Peak int }

func (t ByTime) Price(b Booking) int {
	if b.Peak {
		return b.Hours * t.Peak
	}
	return b.Hours * t.Normal
}

type Discount struct {
	Base    Rule
	Percent int
}

func (d Discount) Price(b Booking) int {
	full := d.Base.Price(b)
	return full - full*d.Percent/100
}

func Cheapest(b Booking, rules ...Rule) (int, bool) {
	if len(rules) == 0 {
		return 0, false
	}
	best := rules[0].Price(b)
	for _, r := range rules[1:] {
		best = min(best, r.Price(b))
	}
	return best, true
}

func Check(b Booking) error {
	if b.Hours <= 0 {
		return &HoursError{Hours: b.Hours}
	}
	return nil
}
