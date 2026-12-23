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
	pc := 0
	for step := 0; step < maxSteps; step++ {
		if pc < 0 || pc >= len(prog) {
			return 0, ErrBadPC
		}
		in := prog[pc] // fetch
		pc++
		switch in.Op { // decode + execute
		case LOADI:
			r[in.A] = in.B
		case LOAD:
			addr := r[in.B]
			if addr < 0 || addr >= len(mem) {
				return 0, ErrBadAddr
			}
			r[in.A] = mem[addr]
		case ADD:
			r[in.A] += r[in.B]
		case JLT:
			if r[in.A] < r[in.B] {
				pc = in.C
			}
		case HALT:
			return r[in.A], nil
		}
	}
	return 0, ErrTooLong
}
