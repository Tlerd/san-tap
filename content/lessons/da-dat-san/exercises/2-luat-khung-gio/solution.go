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

func onSlot(t time.Time) bool { return t.Unix()%1800 == 0 && t.Nanosecond() == 0 }

func Quote(c Court, now, start, end time.Time) (int, error) {
	if !start.After(now) {
		return 0, ErrPast
	}
	minutes := int(end.Sub(start) / time.Minute)
	if !onSlot(start) || !onSlot(end) || minutes < 60 {
		return 0, ErrBadSlot
	}
	local := start.In(vn)
	from := local.Hour()*60 + local.Minute()
	to := from + minutes
	if from < c.Open || to > c.Close {
		return 0, ErrClosed
	}
	total := 0
	for m := from; m < to; m += 30 {
		rate := c.Normal
		if m >= 17*60 && m < 21*60 {
			rate = c.Peak
		}
		total += rate
	}
	return total / 2, nil
}
