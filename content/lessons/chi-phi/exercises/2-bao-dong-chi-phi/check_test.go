package exercise

import (
	"slices"
	"testing"
)

func flat(n, v int) []int { return slices.Repeat([]int{v}, n) }

func TestAlerts(t *testing.T) {
	check := func(name string, daily []int, budget int, want ...string) {
		t.Run(name, func(t *testing.T) {
			before := slices.Clone(daily)
			got := Alerts(daily, budget, 30)
			if !slices.Equal(got, want) {
				t.Errorf("Ngân sách %d, các ngày %v: muốn %v, nhận %v", budget, before, want, got)
			}
			if !slices.Equal(daily, before) {
				t.Errorf("Đừng sắp xếp slice của người gọi: %v thành %v", before, daily)
			}
		})
	}
	check("đều đặn trong ngân sách", flat(10, 100), 3000)
	check("chưa vượt nhưng sẽ vượt cuối tháng", flat(10, 100), 2999, "forecast")
	check("đã vượt thì báo over, không báo forecast", flat(10, 100), 999, "over")
	check("một ngày nhọn không làm phồng dự báo", append(flat(9, 100), 900), 4000, "spike")
	check("chi phí tăng hẳn thì dự báo theo mức mới", append(flat(5, 100), flat(5, 300)...), 6000, "forecast")
	check("ít hơn 8 ngày chưa đủ để gọi là nhọn", []int{300, 100, 100, 900}, 100000)
}
