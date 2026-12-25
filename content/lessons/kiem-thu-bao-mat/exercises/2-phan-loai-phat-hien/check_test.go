package exercise

import (
	"slices"
	"testing"
	"time"
)

var today = time.Date(2026, 12, 25, 0, 0, 0, 0, time.UTC)

func TestGate(t *testing.T) {
	later := today.AddDate(0, 2, 0)

	t.Run("mức độ theo dải CVSS", func(t *testing.T) {
		for s, want := range map[float64]string{0: "none", 0.1: "low", 3.9: "low", 4: "medium", 6.9: "medium", 7: "high", 8.9: "high", 9: "critical", 10: "critical"} {
			if got := Severity(s); got != want {
				t.Errorf("Severity(%v): muốn %s, nhận %s", s, want, got)
			}
		}
	})

	t.Run("chỉ chặn lỗi nặng mà mã gọi tới được", func(t *testing.T) {
		block, warn := Gate([]Finding{
			{"C", 9.8, true}, {"B", 7.0, true}, {"A", 9.8, false}, {"D", 6.9, true},
		}, nil, today)
		if !slices.Equal(block, []string{"B", "C"}) || !slices.Equal(warn, []string{"A", "D"}) {
			t.Errorf("muốn chặn [B C] và cảnh báo [A D], nhận %v và %v", block, warn)
		}
	})

	f := []Finding{{"X", 8, true}}

	t.Run("bỏ qua có lý do và còn hạn thì im", func(t *testing.T) {
		block, warn := Gate(f, []Ignore{{"X", "không có route upload", later}}, today)
		if len(block)+len(warn) != 0 {
			t.Errorf("muốn rỗng, nhận chặn %v cảnh báo %v", block, warn)
		}
	})

	t.Run("hết hạn hoặc thiếu lý do thì vẫn chặn", func(t *testing.T) {
		for name, ig := range map[string]Ignore{
			"hết hạn hôm nay": {"X", "lý do cũ", today},
			"quá hạn":         {"X", "lý do cũ", today.AddDate(0, 0, -1)},
			"thiếu lý do":     {"X", "  ", later},
			"khác ID":         {"Y", "lý do", later},
		} {
			if block, _ := Gate(f, []Ignore{ig}, today); !slices.Equal(block, []string{"X"}) {
				t.Errorf("%s: muốn chặn [X], nhận %v", name, block)
			}
		}
	})
}
