package exercise

import "errors"

var ErrBadSlot = errors.New("khung giờ không hợp lệ")

type Rate struct{ Normal, Peak int64 }

// Field viết thường: ngoài package không tự dựng được Slot sai.
type Slot struct{ start, end int }

func NewSlot(start, end int) (Slot, error) {
	return Slot{start, end}, nil
}

// Bản cũ: chọn giá theo giờ bắt đầu cho cả lượt.
func (s Slot) Price(rate Rate) int64 {
	hour := rate.Normal
	if s.start >= 1020 && s.start < 1320 {
		hour = rate.Peak
	}
	return hour * int64(s.end-s.start) / 60
}

func (s Slot) Overlaps(o Slot) bool {
	return s.start <= o.end && o.start <= s.end
}
