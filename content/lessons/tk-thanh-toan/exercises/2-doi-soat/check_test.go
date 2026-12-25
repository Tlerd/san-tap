package exercise

import (
	"slices"
	"testing"
	"time"
)

var cutoff = time.Date(2030, 1, 2, 0, 0, 0, 0, time.UTC)

func old(ref string, amount int) Line { return Line{ref, amount, cutoff.Add(-time.Hour)} }
func recent(ref string, amount int) Line { return Line{ref, amount, cutoff.Add(time.Hour)} }

func TestReconcile(t *testing.T) {
	cases := []struct {
		name         string
		ours, theirs []Line
		want         []Diff
	}{
		{"khớp hết, kể cả hoàn chia hai lần",
			[]Line{old("A", 200), old("A", -50), old("A", -30)},
			[]Line{old("A", -80), old("A", 200)}, nil},
		{"tổng bằng nhau nhưng lệch từng đơn",
			[]Line{old("A", 200), old("B", 100)},
			[]Line{old("A", 100), old("B", 200)},
			[]Diff{{"A", "amount"}, {"B", "amount"}}},
		{"thiếu mỗi bên một đơn",
			[]Line{old("A", 200)}, []Line{old("B", 200)},
			[]Diff{{"A", "missing_provider"}, {"B", "missing_ours"}}},
		{"đơn vừa tạo chưa vội kết luận",
			[]Line{recent("A", 200)}, nil, nil},
		{"đơn vừa tạo mà cổng đã có nhưng sai tiền",
			[]Line{recent("A", 200)}, []Line{recent("A", 20)},
			[]Diff{{"A", "amount"}}},
		{"cổng thu hai lần",
			[]Line{old("A", 200)}, []Line{old("A", 200), old("A", 200)},
			[]Diff{{"A", "amount"}, {"A", "double_charge"}}},
		{"cổng hoàn mà mình không ghi",
			[]Line{old("A", 200)}, []Line{old("A", 200), old("A", -200)},
			[]Diff{{"A", "missing_ours"}}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got := Reconcile(c.ours, c.theirs, cutoff)
			if !slices.Equal(got, c.want) {
				t.Errorf("Muốn %v, nhận %v", c.want, got)
			}
		})
	}
}
