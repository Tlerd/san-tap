package exercise

import (
	"errors"
	"time"
)

var (
	ErrPast    = errors.New("giờ đã qua")
	ErrBadSlot = errors.New("khung giờ không hợp lệ")
	ErrClosed  = errors.New("sân đóng cửa")
)

var vn = time.FixedZone("ICT", 7*3600)

type Court struct {
	Open, Close  int // phút trong ngày
	Normal, Peak int // đồng mỗi giờ
}

// Quote đang lấy một mức giá theo giờ bắt đầu, theo múi giờ nhận được.
func Quote(c Court, now, start, end time.Time) (int, error) {
	rate := c.Normal
	if start.Hour() >= 17 && start.Hour() < 21 {
		rate = c.Peak
	}
	return int(end.Sub(start).Hours() * float64(rate)), nil
}
