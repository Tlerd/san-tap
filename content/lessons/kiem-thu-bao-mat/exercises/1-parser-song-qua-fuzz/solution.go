package exercise

import "errors"

var ErrSlot = errors.New("khung giờ không hợp lệ")

func digits(a, b byte) (int, bool) {
	if a < '0' || a > '9' || b < '0' || b > '9' {
		return 0, false
	}
	return int(a-'0')*10 + int(b-'0'), true
}

// clock đọc "HH:MM", nhận thêm "24:00".
func clock(s string) (int, bool) {
	if len(s) != 5 || s[2] != ':' {
		return 0, false
	}
	h, ok1 := digits(s[0], s[1])
	m, ok2 := digits(s[3], s[4])
	if !ok1 || !ok2 || m > 59 || h > 24 || h == 24 && m != 0 {
		return 0, false
	}
	return h*60 + m, true
}

// ParseSlot đọc "19:00-20:00".
func ParseSlot(s string) (start, end int, err error) {
	if len(s) != 11 || s[5] != '-' {
		return 0, 0, ErrSlot
	}
	start, ok1 := clock(s[:5])
	end, ok2 := clock(s[6:])
	if !ok1 || !ok2 || end <= start {
		return 0, 0, ErrSlot
	}
	return start, end, nil
}
