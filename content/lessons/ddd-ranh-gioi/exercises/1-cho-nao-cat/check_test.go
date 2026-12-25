package exercise

import "testing"

func history(onlyA, onlyB, both int) []Change {
	var out []Change
	for range onlyA {
		out = append(out, Change{[]string{"dat"}})
	}
	for range onlyB {
		out = append(out, Change{[]string{"gia"}})
	}
	for range both {
		out = append(out, Change{[]string{"dat", "gia", "gia"}})
	}
	return out
}

func TestJudge(t *testing.T) {
	t.Run("ít đổi cùng thì tách", func(t *testing.T) {
		got := Judge(history(60, 24, 6), nil, "dat", "gia", 0.5, 10)
		if !got.Split || got.Reason != "tach" || got.Ratio != 0.2 {
			t.Errorf("6 trên 30 việc của phần ít đổi: muốn tách, Ratio 0.2, nhận %+v", got)
		}
	})

	t.Run("chia cho phần ít đổi hơn, không chia cho tổng", func(t *testing.T) {
		got := Judge(history(100, 2, 18), nil, "dat", "gia", 0.5, 10)
		if got.Split || got.Reason != "doi-cung" || got.Ratio != 0.9 {
			t.Errorf("18 trong 20 việc của phần giá cũng chạm đặt sân: muốn doi-cung 0.9, nhận %+v", got)
		}
	})

	t.Run("bất biến thắng mọi con số", func(t *testing.T) {
		inv := []Invariant{{"tong-tien", []string{"gia", "thanh-toan"}}, {"khong-trung-gio", []string{"dat", "gia"}}}
		got := Judge(history(100, 100, 0), inv, "dat", "gia", 0.5, 10)
		if got.Split || got.Reason != "invariant:khong-trung-gio" {
			t.Errorf("Hai phần chung một bất biến thì không tách, nhận %+v", got)
		}
	})

	t.Run("lịch sử quá ít thì chưa kết luận", func(t *testing.T) {
		got := Judge(history(50, 3, 0), nil, "dat", "gia", 0.5, 10)
		if got.Split || got.Reason != "chua-du" {
			t.Errorf("Phần giá mới có 3 việc, muốn chua-du, nhận %+v", got)
		}
		if got = Judge(nil, nil, "dat", "gia", 0.5, 0); got.Reason != "chua-du" {
			t.Errorf("Không có việc nào thì không chia được, nhận %+v", got)
		}
	})
}
