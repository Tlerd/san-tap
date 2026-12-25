package exercise

import (
	"math/bits"
	"slices"
	"testing"
)

func run(t *testing.T, good, bad, first int, skip ...int) ([]int, int) {
	t.Helper()
	seen := map[int]bool{}
	got := FirstBad(good, bad, func(i int) Verdict {
		if i <= good || i >= bad {
			t.Fatalf("check(%d): chỉ được thử commit nằm giữa %d và %d", i, good, bad)
		}
		if seen[i] {
			t.Fatalf("check(%d) bị gọi hai lần", i)
		}
		seen[i] = true
		if slices.Contains(skip, i) {
			return Skip
		}
		if i >= first {
			return Bad
		}
		return Good
	})
	return got, len(seen)
}

func TestFirstBad(t *testing.T) {
	t.Run("tìm đúng ở mọi vị trí", func(t *testing.T) {
		for first := 11; first <= 30; first++ {
			if got, _ := run(t, 10, 30, first); !slices.Equal(got, []int{first}) {
				t.Fatalf("lỗi vào ở %d: nhận %v", first, got)
			}
		}
	})
	t.Run("số lần thử theo log2", func(t *testing.T) {
		for _, n := range []int{2, 40, 1000, 1 << 16} {
			limit := bits.Len(uint(n - 1))
			for _, first := range []int{1, n / 2, n - 1, n} {
				if _, calls := run(t, 0, n, first); calls > limit {
					t.Fatalf("%d commit, lỗi ở %d: gọi %d lần, tối đa %d. Đang dò lần lượt?", n, first, calls, limit)
				}
			}
		}
	})
	t.Run("một commit không build được ở xa đáp án", func(t *testing.T) {
		if got, _ := run(t, 0, 16, 13, 8); !slices.Equal(got, []int{13}) {
			t.Errorf("muốn [13], nhận %v. Skip thì thử commit khác, đừng coi là tốt hay xấu", got)
		}
	})
	t.Run("skip che mất đáp án thì trả mọi ứng viên", func(t *testing.T) {
		if got, _ := run(t, 0, 16, 9, 9, 10); !slices.Equal(got, []int{9, 10, 11}) {
			t.Errorf("muốn [9 10 11], nhận %v", got)
		}
		if got, _ := run(t, 0, 4, 2, 1, 2, 3); !slices.Equal(got, []int{1, 2, 3, 4}) {
			t.Errorf("muốn [1 2 3 4], nhận %v", got)
		}
	})
}
