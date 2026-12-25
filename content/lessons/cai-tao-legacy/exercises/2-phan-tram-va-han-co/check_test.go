package exercise

import (
	"fmt"
	"slices"
	"testing"
)

func in(f Flag) map[string]bool {
	out := map[string]bool{}
	for i := range 2000 {
		if u := fmt.Sprintf("user-%d", i); Enabled(f, u) {
			out[u] = true
		}
	}
	return out
}

func TestFlags(t *testing.T) {
	t.Run("một người luôn nhận cùng kết quả", func(t *testing.T) {
		f := Flag{Name: "gia-moi", Percent: 50}
		a, b := in(f), in(f)
		for u := range a {
			if !b[u] {
				t.Fatalf("%s lúc bật lúc tắt. Đừng dùng số ngẫu nhiên", u)
			}
		}
	})

	t.Run("tăng phần trăm không đuổi ai ra", func(t *testing.T) {
		small, big := in(Flag{Name: "gia-moi", Percent: 10}), in(Flag{Name: "gia-moi", Percent: 30})
		for u := range small {
			if !big[u] {
				t.Fatalf("%s ở nhóm 10%% nhưng mất ở 30%%", u)
			}
		}
		if len(small) < 120 || len(small) > 280 || len(big) < 500 || len(big) > 700 {
			t.Errorf("Với 2000 người, 10%% và 30%% phải quanh 200 và 600, nhận %d và %d", len(small), len(big))
		}
	})

	t.Run("mỗi cờ chọn một nhóm khác", func(t *testing.T) {
		a, b := in(Flag{Name: "gia-moi", Percent: 10}), in(Flag{Name: "lich-moi", Percent: 10})
		both := 0
		for u := range a {
			if b[u] {
				both++
			}
		}
		if len(a) == 0 || both*2 > len(a) {
			t.Errorf("%d trên %d người bị chọn ở cả hai cờ. Đưa tên cờ vào chuỗi băm", both, len(a))
		}
	})

	t.Run("cờ quá hạn hoặc không hạn bị nêu tên", func(t *testing.T) {
		got := Overdue([]Flag{
			{Name: "moi", Expires: "2027-03-01"},
			{Name: "cu", Expires: "2026-11-30"},
			{Name: "hom-nay", Expires: "2026-12-25"},
			{Name: "bo-quen"},
		}, "2026-12-25")
		if !slices.Equal(got, []string{"bo-quen", "cu"}) {
			t.Errorf("Muốn [bo-quen cu] (hạn hôm nay chưa quá), nhận %v", got)
		}
	})
}
