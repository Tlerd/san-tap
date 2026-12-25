package exercise

import "testing"

func w(s, e, v int) Op { return Op{s, e, true, v} }
func r(s, e, v int) Op { return Op{s, e, false, v} }

func TestLinearizable(t *testing.T) {
	check := func(name string, want bool, ops []Op) {
		t.Run(name, func(t *testing.T) {
			if got := Linearizable(ops, 0); got != want {
				t.Errorf("Lịch sử %+v (giá trị đầu 0): muốn %v, nhận %v", ops, want, got)
			}
		})
	}
	check("ghi rồi đọc thấy bản mới", true, []Op{w(0, 1, 1), r(2, 3, 1)})
	check("ghi xong mà vẫn đọc bản cũ là sai", false, []Op{w(0, 1, 1), r(2, 3, 0)})
	check("đọc chồng lên lệnh ghi được thấy cũ hoặc mới", true, []Op{w(0, 10, 1), r(1, 2, 0), r(3, 4, 1)})
	check("đã thấy mới rồi lại thấy cũ là sai", false, []Op{w(0, 10, 1), r(1, 2, 1), r(3, 4, 0)})
	check("hai lần ghi nối tiếp không được đọc ngược thứ tự", false, []Op{w(0, 1, 1), w(2, 3, 2), r(4, 5, 1)})
	check("hai lần ghi chồng nhau xếp được theo lần đọc", true, []Op{w(0, 5, 2), w(1, 4, 1), r(6, 7, 2)})
}
