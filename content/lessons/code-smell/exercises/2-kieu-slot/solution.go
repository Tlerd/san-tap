package exercise

import "errors"

var ErrBadSlot = errors.New("khung giờ không hợp lệ")

type Rate struct{ Normal, Peak int64 }

// Field viết thường: ngoài package không tự dựng được Slot sai.
type Slot struct{ start, end int }

const (
	half      = 30
	dayEnd    = 24 * 60
	peakStart = 17 * 60
	peakEnd   = 22 * 60
)

func NewSlot(start, end int) (Slot, error) {
	if start < 0 || end > dayEnd || start%half != 0 || end%half != 0 || end-start < 2*half {
		return Slot{}, ErrBadSlot
	}
	return Slot{start, end}, nil
}

func (s Slot) Price(rate Rate) int64 {
	var sum int64
	for m := s.start; m < s.end; m += half {
		if m >= peakStart && m < peakEnd {
			sum += rate.Peak
		} else {
			sum += rate.Normal
		}
	}
	return sum / 2
}

func (s Slot) Overlaps(o Slot) bool {
	return s.start < o.end && o.start < s.end
}
