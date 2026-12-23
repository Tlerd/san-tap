package exercise

import (
	"fmt"
	"slices"
	"testing"
)

func even(n int, dbs ...string) []string {
	out := make([]string, n)
	for i := range out {
		out[i] = dbs[i%len(dbs)]
	}
	return out
}

func apply(t *testing.T, buckets []string, moves []Move, newDB string) []string {
	t.Helper()
	out := slices.Clone(buckets)
	seen := map[int]bool{}
	for _, m := range moves {
		if m.To != newDB {
			t.Fatalf("Bucket %d chuyển sang %q. Chỉ được chuyển sang database mới %q", m.Bucket, m.To, newDB)
		}
		if seen[m.Bucket] || out[m.Bucket] != m.From {
			t.Fatalf("Move %+v sai: bucket trùng lặp hoặc From không phải chủ hiện tại", m)
		}
		seen[m.Bucket] = true
		out[m.Bucket] = m.To
	}
	return out
}

func balanced(t *testing.T, buckets []string) {
	t.Helper()
	count := map[string]int{}
	for _, db := range buckets {
		count[db]++
	}
	lo, hi := len(buckets), 0
	for _, n := range count {
		lo, hi = min(lo, n), max(hi, n)
	}
	if hi-lo > 1 {
		t.Errorf("Số bucket mỗi database lệch quá 1: %v", count)
	}
}

func TestRouter(t *testing.T) {
	t.Run("256 bucket thêm database thứ năm chỉ chuyển 51", func(t *testing.T) {
		b := even(256, "d1", "d2", "d3", "d4")
		orig := slices.Clone(b)
		moves := PlanAdd(b, "d5")
		if !slices.Equal(b, orig) {
			t.Fatal("PlanAdd không được sửa slice đầu vào")
		}
		if len(moves) != 51 {
			t.Fatalf("Muốn chuyển 51 bucket (khoảng 20%%), nhận %d", len(moves))
		}
		balanced(t, apply(t, b, moves, "d5"))
		for range 20 {
			if !slices.Equal(moves, PlanAdd(b, "d5")) {
				t.Fatal("Cùng đầu vào phải cho cùng kế hoạch. Đừng phụ thuộc thứ tự duyệt map")
			}
		}
	})
	t.Run("thêm tiếp database thứ sáu vẫn cân", func(t *testing.T) {
		b := even(256, "d1", "d2", "d3", "d4")
		b = apply(t, b, PlanAdd(b, "d5"), "d5")
		b = apply(t, b, PlanAdd(b, "d6"), "d6")
		balanced(t, b)
	})
	t.Run("database đã có thì không chuyển gì", func(t *testing.T) {
		if m := PlanAdd(even(16, "d1", "d2"), "d2"); len(m) != 0 {
			t.Errorf("Muốn kế hoạch rỗng, nhận %d move", len(m))
		}
	})
	t.Run("cụm lớn dùng ghi đè", func(t *testing.T) {
		r := &Router{Buckets: even(256, "d1", "d2"), Override: map[int]string{42: "vip"}}
		if got := r.DB(42); got != "vip" {
			t.Errorf("Cụm 42 muốn ở vip, nhận %q. Ghi đè phải được xét trước bucket", got)
		}
		if got, want := r.DB(7), r.Buckets[bucketOf(7, 256)]; got != want {
			t.Errorf("Cụm 7 muốn %q, nhận %q", want, got)
		}
	})
	t.Run("tra đơn theo mã", func(t *testing.T) {
		r := &Router{Buckets: even(8, "d1", "d2"), Override: map[int]string{42: "vip"}, Codes: map[string]int{"BK1": 42}}
		if db, ok := r.ByCode("BK1"); !ok || db != "vip" {
			t.Errorf("BK1 thuộc cụm 42: muốn (vip, true), nhận (%q, %v)", db, ok)
		}
		if db, ok := r.ByCode(fmt.Sprint("BK", 999)); ok || db != "" {
			t.Errorf("Mã lạ muốn (\"\", false), nhận (%q, %v). Đừng định tuyến bừa theo venue 0", db, ok)
		}
	})
}
