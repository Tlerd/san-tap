package exercise

import (
	"math"
	"testing"
)

// 28 ngày, mỗi ngày 10.000 lượt: budget 99,9% là 280 lượt.
func days(n, bad int) []Day {
	out := make([]Day, n)
	for i := range out {
		out[i] = Day{10000, bad}
	}
	return out
}

func TestPolicy(t *testing.T) {
	t.Run("hỏng 5 lượt mỗi ngày thì còn một nửa budget", func(t *testing.T) {
		if got := BudgetLeft(days(28, 5), 0.999); math.Abs(got-0.5) > 1e-6 {
			t.Errorf("Muốn 0,5, nhận %v", got)
		}
	})
	t.Run("chỉ tính 28 ngày gần nhất", func(t *testing.T) {
		history := append(days(10, 500), days(28, 5)...)
		if got := BudgetLeft(history, 0.999); math.Abs(got-0.5) > 1e-6 {
			t.Errorf("Lỗi cũ hơn 28 ngày phải rơi khỏi cửa sổ: muốn 0,5, nhận %v", got)
		}
	})
	t.Run("không có request thì budget còn nguyên", func(t *testing.T) {
		if got := BudgetLeft(nil, 0.999); got != 1 {
			t.Errorf("Muốn 1, nhận %v", got)
		}
	})
	t.Run("vượt budget thì dừng tính năng", func(t *testing.T) {
		d := days(28, 20)
		if got := BudgetLeft(d, 0.999); got >= 0 {
			t.Errorf("Hỏng gấp đôi budget phải ra số âm, nhận %v", got)
		}
		if CanRelease(d, 0.999, "feature") {
			t.Error("Vượt budget thì \"feature\" phải bị chặn")
		}
	})
	t.Run("vượt budget vẫn cho bản P0 và bảo mật", func(t *testing.T) {
		d := days(28, 20)
		if !CanRelease(d, 0.999, "p0") || !CanRelease(d, 0.999, "security") {
			t.Error("\"p0\" và \"security\" phải được phát hành dù hết budget")
		}
	})
	t.Run("còn budget thì phát hành bình thường", func(t *testing.T) {
		if !CanRelease(days(28, 5), 0.999, "feature") {
			t.Error("Còn nửa budget mà \"feature\" bị chặn")
		}
	})
	t.Run("sự cố hơn 20% budget cần postmortem", func(t *testing.T) {
		d := days(28, 0)
		if NeedsPostmortem(d, 0.999, 50) {
			t.Error("50 lượt trong budget 280 là dưới 20%, không bắt buộc")
		}
		if !NeedsPostmortem(d, 0.999, 60) {
			t.Error("60 lượt là hơn 20% của 280 (56 lượt), cần postmortem")
		}
	})
}
