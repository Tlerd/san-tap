package exercise

import (
	"errors"
	"testing"
)

// Cộng mem[0..n-1]. r0 = tổng, r1 = chỉ số, r2 = n, r3 = ô tạm.
func sumProgram(n int) []Instr {
	return []Instr{
		{Op: LOADI, A: 2, B: n},       // 0
		{Op: LOAD, A: 3, B: 1},        // 1: đầu vòng lặp
		{Op: ADD, A: 0, B: 3},         // 2
		{Op: LOADI, A: 3, B: 1},       // 3
		{Op: ADD, A: 1, B: 3},         // 4
		{Op: JLT, A: 1, B: 2, C: 1},   // 5
		{Op: HALT, A: 0},              // 6
	}
}

func TestRun(t *testing.T) {
	t.Run("hai lệnh đơn giản rồi dừng", func(t *testing.T) {
		got, err := Run([]Instr{{Op: LOADI, A: 1, B: 200}, {Op: HALT, A: 1}}, nil, 10)
		if err != nil || got != 200 {
			t.Errorf("LOADI rồi HALT: muốn 200 và không lỗi, nhận %d, %v", got, err)
		}
	})
	t.Run("vòng lặp cộng giá 4 lượt đặt", func(t *testing.T) {
		got, err := Run(sumProgram(4), []int{120, 200, 200, 150}, 100)
		if err != nil || got != 670 {
			t.Errorf("Tổng giá: muốn 670 và không lỗi, nhận %d, %v. Lệnh nhảy phải đặt PC đúng bằng C, không cộng thêm 1", got, err)
		}
	})
	t.Run("lệnh nhảy tới đúng số lệnh", func(t *testing.T) {
		prog := []Instr{
			{Op: LOADI, A: 1, B: 1},
			{Op: JLT, A: 0, B: 1, C: 3},
			{Op: HALT, A: 0},
			{Op: LOADI, A: 2, B: 7},
			{Op: HALT, A: 2},
		}
		got, err := Run(prog, nil, 20)
		if err != nil || got != 7 {
			t.Errorf("Nhảy tới lệnh số 3: muốn 7, nhận %d, %v", got, err)
		}
	})
	t.Run("vòng lặp vô hạn bị chặn", func(t *testing.T) {
		prog := []Instr{{Op: LOADI, A: 1, B: 1}, {Op: JLT, A: 0, B: 1, C: 0}}
		if _, err := Run(prog, nil, 1000); !errors.Is(err, ErrTooLong) {
			t.Errorf("Vòng lặp không có lối ra: muốn ErrTooLong, nhận %v", err)
		}
	})
	t.Run("chạy quá cuối chương trình", func(t *testing.T) {
		if _, err := Run([]Instr{{Op: LOADI, A: 0, B: 1}}, nil, 10); !errors.Is(err, ErrBadPC) {
			t.Errorf("Không có HALT: muốn ErrBadPC, nhận %v", err)
		}
	})
	t.Run("đọc ngoài bộ nhớ không được panic", func(t *testing.T) {
		if _, err := Run(sumProgram(5), []int{1, 2}, 100); !errors.Is(err, ErrBadAddr) {
			t.Errorf("Đọc mem[2] khi chỉ có 2 ô: muốn ErrBadAddr, nhận %v", err)
		}
	})
}
