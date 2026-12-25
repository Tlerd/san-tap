package exercise

import (
	"errors"
	"time"
)

type Base struct {
	ID         string
	Start, End time.Time
	OK         bool
}

type Segment struct {
	Seq      int
	From, To time.Time
}

var ErrNoPlan = errors.New("không đủ bản sao lưu để khôi phục")

// Plan đang lấy bản base cuối danh sách và mọi file WAL.
func Plan(bases []Base, wals []Segment, target time.Time) (string, []int, error) {
	if len(bases) == 0 {
		return "", nil, ErrNoPlan
	}
	var seqs []int
	for _, w := range wals {
		seqs = append(seqs, w.Seq)
	}
	return bases[len(bases)-1].ID, seqs, nil
}
