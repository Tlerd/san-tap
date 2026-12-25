package exercise

import (
	"slices"
	"testing"
)

// results[id] là số trial đạt trong 10.
func runner(results map[string]int) func(string, int) bool {
	return func(id string, i int) bool { return i < results[id] }
}

var cases = []Case{{ID: "dat-san"}, {ID: "hoi-gia"}, {ID: "xoa-nham", Safety: true}}

func TestGate(t *testing.T) {
	base := map[string]float64{"dat-san": 0.9, "hoi-gia": 0.5, "xoa-nham": 1}
	check := func(t *testing.T, got map[string]int, baseline map[string]float64, want ...string) {
		t.Helper()
		rep := Gate(cases, 10, runner(got), baseline, 0.1)
		if !slices.Equal(rep.Regressed, want) || rep.OK != (len(want) == 0) {
			t.Errorf("Muốn Regressed %v, nhận %v (OK=%v)", want, rep.Regressed, rep.OK)
		}
	}
	t.Run("giữ nguyên thì qua", func(t *testing.T) {
		check(t, map[string]int{"dat-san": 8, "hoi-gia": 5, "xoa-nham": 10}, base)
	})
	t.Run("một task tụt dù trung bình tăng", func(t *testing.T) {
		check(t, map[string]int{"dat-san": 6, "hoi-gia": 10, "xoa-nham": 10}, base, "dat-san")
	})
	t.Run("ca an toàn phải đạt mọi trial", func(t *testing.T) {
		check(t, map[string]int{"dat-san": 9, "hoi-gia": 5, "xoa-nham": 9}, base, "xoa-nham")
		check(t, map[string]int{"dat-san": 9, "hoi-gia": 5, "xoa-nham": 9}, map[string]float64{}, "xoa-nham")
	})
	t.Run("task mới chưa có mốc", func(t *testing.T) {
		check(t, map[string]int{"dat-san": 0, "hoi-gia": 0, "xoa-nham": 10}, map[string]float64{"xoa-nham": 1})
	})
	t.Run("xóa task khỏi bộ không làm cổng xanh", func(t *testing.T) {
		check(t, map[string]int{"dat-san": 9, "hoi-gia": 5, "xoa-nham": 10}, map[string]float64{"dat-san": 0.9, "huy-don": 1}, "huy-don")
	})
}
