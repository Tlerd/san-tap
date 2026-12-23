package exercise

import (
	"fmt"
	"testing"
)

const keys = 20000

func build(vnodes int, nodes ...string) *Ring {
	r := NewRing(vnodes)
	for _, n := range nodes {
		r.Add(n)
	}
	return r
}

func owners(r *Ring) []string {
	out := make([]string, keys)
	for i := range out {
		out[i] = r.Get(fmt.Sprintf("venue-%d", i))
	}
	return out
}

func TestRing(t *testing.T) {
	t.Run("vòng rỗng không có chủ", func(t *testing.T) {
		if got := NewRing(10).Get("venue-1"); got != "" {
			t.Errorf("Muốn chuỗi rỗng, nhận %q", got)
		}
	})
	t.Run("thứ tự thêm node không đổi kết quả", func(t *testing.T) {
		a, b := owners(build(50, "a", "b", "c")), owners(build(50, "c", "a", "b"))
		for i := range a {
			if a[i] != b[i] || a[i] == "" {
				t.Fatalf("venue-%d: %q và %q. Cùng tập node phải cho cùng chủ, kể cả khóa nằm sau điểm cuối", i, a[i], b[i])
			}
		}
	})
	t.Run("thêm node thứ năm chỉ chuyển khóa sang node mới", func(t *testing.T) {
		r := build(200, "a", "b", "c", "d")
		before := owners(r)
		r.Add("e")
		moved := 0
		for i, now := range owners(r) {
			if now != before[i] {
				moved++
				if now != "e" {
					t.Fatalf("venue-%d đi từ %q sang %q. Khóa đã đổi chủ thì chỉ được về node mới e", i, before[i], now)
				}
			}
		}
		share := float64(moved) / keys
		if share < 0.13 || share > 0.28 {
			t.Errorf("Muốn khoảng 20%% khóa chuyển sang e, nhận %.0f%%. Modulo sẽ cho khoảng 80%%", share*100)
		}
	})
	t.Run("bớt node chỉ chuyển khóa của node đó", func(t *testing.T) {
		r := build(100, "a", "b", "c", "d")
		before := owners(r)
		r.Remove("b")
		for i, now := range owners(r) {
			if now == "b" {
				t.Fatalf("venue-%d vẫn thuộc b sau khi bỏ b", i)
			}
			if before[i] != "b" && now != before[i] {
				t.Fatalf("venue-%d không thuộc b mà vẫn đổi từ %q sang %q", i, before[i], now)
			}
		}
	})
	t.Run("nhiều node ảo cho tải đều", func(t *testing.T) {
		count := map[string]int{}
		for _, n := range owners(build(200, "a", "b", "c", "d")) {
			count[n]++
		}
		for _, n := range []string{"a", "b", "c", "d"} {
			share := float64(count[n]) / keys
			if share < 0.19 || share > 0.31 {
				t.Errorf("Node %s giữ %.0f%% khóa, muốn gần 25%%. Mỗi node cần %d điểm khác nhau", n, share*100, 200)
			}
		}
	})
}
