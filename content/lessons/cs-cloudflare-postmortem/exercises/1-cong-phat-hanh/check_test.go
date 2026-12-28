package exercise

import (
	"errors"
	"slices"
	"testing"
)

type fake struct {
	sets    []int
	results map[int][2]int // phần trăm -> {request, lỗi}
}

func (f *fake) Set(p int) { f.sets = append(f.sets, p) }

func (f *fake) Observe() (int, int) {
	r := f.results[f.sets[len(f.sets)-1]]
	return r[0], r[1]
}

var stages = []int{1, 10, 50, 100}

func run(t *testing.T, f *fake, wantReached int, wantErr error, wantSets []int) {
	t.Helper()
	got, err := Rollout(f, stages, 100, 0.01)
	if !errors.Is(err, wantErr) {
		t.Errorf("Lỗi trả về: muốn %v, nhận %v", wantErr, err)
	}
	if got != wantReached {
		t.Errorf("Tầng cao nhất đã đạt: muốn %d, nhận %d", wantReached, got)
	}
	if !slices.Equal(f.sets, wantSets) {
		t.Errorf("Các lần gọi Set: muốn %v, nhận %v", wantSets, f.sets)
	}
}

func TestRollout(t *testing.T) {
	ok := [2]int{1000, 5}
	t.Run("mọi tầng khỏe thì đi tới 100", func(t *testing.T) {
		run(t, &fake{results: map[int][2]int{1: ok, 10: ok, 50: ok, 100: ok}}, 100, nil, []int{1, 10, 50, 100})
	})
	t.Run("lỗi 5 phần trăm ở tầng 10 thì dừng và quay lui", func(t *testing.T) {
		run(t, &fake{results: map[int][2]int{1: ok, 10: {1000, 50}, 50: ok, 100: ok}}, 1, ErrHalted, []int{1, 10, 0})
	})
	t.Run("tầng đầu không có request nào thì không được đi tiếp", func(t *testing.T) {
		run(t, &fake{results: map[int][2]int{10: ok, 50: ok, 100: ok}}, 0, ErrNotEnoughData, []int{1, 0})
	})
	t.Run("ít mẫu quá thì dù không lỗi cũng quay lui", func(t *testing.T) {
		run(t, &fake{results: map[int][2]int{1: ok, 10: {99, 0}, 50: ok, 100: ok}}, 1, ErrNotEnoughData, []int{1, 10, 0})
	})
	t.Run("lỗi đúng bằng ngưỡng thì vẫn qua", func(t *testing.T) {
		edge := [2]int{1000, 10}
		run(t, &fake{results: map[int][2]int{1: edge, 10: edge, 50: edge, 100: edge}}, 100, nil, []int{1, 10, 50, 100})
	})
}
