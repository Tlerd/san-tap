package exercise

import (
	"errors"
	"strconv"
	"strings"
)

var ErrSlot = errors.New("khung giờ không hợp lệ")

// ParseSlot đọc "19:00-20:00".
func ParseSlot(s string) (start, end int, err error) {
	p := strings.Split(s, "-")
	h1, _ := strconv.Atoi(p[0][:2])
	m1, _ := strconv.Atoi(p[0][3:])
	h2, _ := strconv.Atoi(p[1][:2])
	m2, _ := strconv.Atoi(p[1][3:])
	return h1*60 + m1, h2*60 + m2, nil
}
