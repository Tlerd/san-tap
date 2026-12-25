package exercise

import (
	"math"
	"slices"
	"testing"
)

const slo = 0.999

// drill: 360 phút sạch, rồi lỗi với số Bad mỗi phút trên 1000 request.
func drill(bad, minutes int) []Minute {
	h := slices.Repeat([]Minute{{1000, 0}}, 360)
	return append(h, slices.Repeat([]Minute{{1000, bad}}, minutes)...)
}

func TestDrill(t *testing.T) {
	t.Run("lỗi 5% kêu sau 18 phút", func(t *testing.T) {
		if got := PageAt(drill(50, 120), slo); got != 377 {
			t.Errorf("muốn phút 377 (phút lỗi thứ 18), nhận %d. Chỉ xét cửa sổ 5 phút thì kêu quá sớm", got)
		}
		if got := PageAt(drill(1000, 30), slo); got != 360 {
			t.Errorf("sập hoàn toàn phải kêu ngay phút lỗi đầu (360), nhận %d", got)
		}
	})
	t.Run("lỗi vừa phải do tầng chậm bắt", func(t *testing.T) {
		if got := PageAt(drill(11, 400), slo); got != 556 {
			t.Errorf("lỗi 1,1%% không chạm 14,4; tầng 6 giờ kêu ở phút 556, nhận %d", got)
		}
		if got := PageAt(drill(5, 1000), slo); got != -1 {
			t.Errorf("lỗi 0,5%% (burn rate 5) không đủ gọi người, nhận %d", got)
		}
	})
	t.Run("lỗi chớp nhoáng không gọi", func(t *testing.T) {
		h := append(drill(1000, 0), slices.Repeat([]Minute{{1000, 500}}, 1)...)
		h = append(h, slices.Repeat([]Minute{{1000, 0}}, 30)...)
		if got := PageAt(h, slo); got != -1 {
			t.Errorf("một phút lỗi 50%% chỉ là 0,83%% của một giờ: không gọi, nhận %d", got)
		}
		if PageAt(nil, slo) != -1 || PageAt(slices.Repeat([]Minute{{0, 0}}, 5), slo) != -1 {
			t.Error("không có request thì không gọi")
		}
	})
	t.Run("budget đã tốn", func(t *testing.T) {
		got := BudgetUsed(drill(50, 18), slo, 43_200_000)
		if math.Abs(got-900.0/43200) > 1e-6 {
			t.Errorf("900 lỗi trên budget 43.200 là khoảng 0,0208, nhận %.4f", got)
		}
	})
	t.Run("phán quyết canary", func(t *testing.T) {
		cases := []struct {
			base, canary Minute
			want, why    string
		}{
			{Minute{10000, 5}, Minute{100, 30}, "wait", "chưa đủ 500 request"},
			{Minute{10000, 5}, Minute{1000, 30}, "rollback", "3% so với 0,05%"},
			{Minute{10000, 280}, Minute{1000, 30}, "incident", "bản cũ cũng lỗi gần bằng"},
			{Minute{10000, 0}, Minute{2000, 1}, "promote", "0,05% chưa vượt mức cho phép"},
			{Minute{10000, 40}, Minute{1000, 6}, "promote", "0,6% chưa gấp đôi 0,4% và chưa tới 1,44%"},
			{Minute{0, 0}, Minute{1000, 30}, "rollback", "bản cũ không có traffic thì tỉ lệ của nó là 0"},
		}
		for _, c := range cases {
			if got := Verdict(c.base, c.canary, slo, 500); got != c.want {
				t.Errorf("%s: muốn %q, nhận %q", c.why, c.want, got)
			}
		}
	})
}
