package exercise

import "testing"

func TestBreakEven(t *testing.T) {
	cases := []struct {
		name    string
		p       Plan
		horizon int
		month   int
		ok      bool
		note    string
	}{
		{"mỗi tháng đỡ 50 thì 600 hoàn vốn ở tháng 12", Plan{70, 600, 20, 0}, 60, 12, true, "600 / (70 - 20) = 12"},
		{"phải trừ chi phí chạy máy riêng", Plan{100, 300, 40, 0}, 60, 5, true, "mỗi tháng chỉ đỡ 60, không phải 100"},
		{"chạy đôi làm hoàn vốn trễ đi", Plan{70, 600, 20, 3}, 60, 17, true, "3 tháng chạy đôi cộng 210 vào phía máy riêng: 810 / 50 = 16,2"},
		{"chia không hết thì tính tháng đầu tiên đã hòa", Plan{70, 610, 20, 0}, 60, 13, true, "tháng 12 vẫn còn thiếu 10"},
		{"chạy máy riêng đắt hơn thì không bao giờ hoàn vốn", Plan{30, 100, 30, 0}, 60, 0, false, "không đỡ được đồng nào"},
		{"hoàn vốn sau thời hạn thì coi như không", Plan{70, 600, 20, 0}, 11, 0, false, "tháng 12 đã ngoài horizon"},
		{"hoàn vốn đúng tháng cuối của thời hạn", Plan{70, 600, 20, 0}, 12, 12, true, "horizon tính cả tháng cuối"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			m, ok := BreakEven(c.p, c.horizon)
			if m != c.month || ok != c.ok {
				t.Errorf("Với %+v, horizon %d: muốn (%d, %v) vì %s, nhận (%d, %v)", c.p, c.horizon, c.month, c.ok, c.note, m, ok)
			}
		})
	}
}
