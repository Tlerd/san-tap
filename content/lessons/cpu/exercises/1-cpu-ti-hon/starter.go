package exercise

import "errors"

var (
	ErrBadPC   = errors.New("con trỏ lệnh ra ngoài chương trình")
	ErrTooLong = errors.New("chạy quá số bước cho phép")
	ErrBadAddr = errors.New("địa chỉ bộ nhớ không hợp lệ")
)

type Op int

const (
	LOADI Op = iota
	LOAD
	ADD
	JLT
	HALT
)

type Instr struct {
	Op      Op
	A, B, C int
}

// Run chạy chương trình trên một nhân tí hon.
func Run(prog []Instr, mem []int, maxSteps int) (int, error) {
	var r [4]int
	// Chỗ này mới chạy lần lượt từ trên xuống, chưa biết nhảy.
	for _, in := range prog {
		switch in.Op {
		case LOADI:
			r[in.A] = in.B
		case HALT:
			return r[in.A], nil
		}
	}
	return 0, nil
}
