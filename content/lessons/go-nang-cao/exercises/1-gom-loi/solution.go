package exercise

import (
	"errors"
	"fmt"
)

var (
	ErrClosed = errors.New("ngoài giờ mở cửa")
	ErrRange  = errors.New("giờ kết thúc phải sau giờ bắt đầu")
)

type Request struct{ Court, Start, End int }

// SlotError cho biết khung nào sai (Index trong danh sách gửi lên) và vì sao.
type SlotError struct {
	Index int
	Court int
	Err   error
}

func (e *SlotError) Error() string {
	return fmt.Sprintf("khung %d (sân %d): %v", e.Index, e.Court, e.Err)
}

func (e *SlotError) Unwrap() error { return e.Err }

// Sân mở từ 5 giờ tới 22 giờ.
func check(i int, r Request) *SlotError {
	switch {
	case r.End <= r.Start:
		return &SlotError{i, r.Court, ErrRange}
	case r.Start < 5 || r.End > 22:
		return &SlotError{i, r.Court, ErrClosed}
	}
	return nil
}

func Validate(reqs []Request) error {
	var errs []error
	for i, r := range reqs {
		if e := check(i, r); e != nil {
			errs = append(errs, e)
		}
	}
	return errors.Join(errs...)
}
