package exercise

import "testing"

var day = []int{0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 1, 2, 2, 1, 1, 2, 3, 5, 7, 8, 7, 4, 2, 1}

func TestBest(t *testing.T) {
	check := func(name string, load []int, res, od, n, cost int) {
		t.Run(name, func(t *testing.T) {
			gotN, gotCost := Best(load, res, od)
			if gotN != n || gotCost != cost {
				t.Errorf("Muốn cam kết %d máy, %d đồng; nhận %d máy, %d đồng", n, cost, gotN, gotCost)
			}
		})
	}
	check("chỉ cam kết phần đáy, không cam kết đỉnh", day, 600, 1000, 1, 49400)
	check("cam kết rẻ hơn thì đáy dày hơn", day, 300, 1000, 2, 36400)
	check("cam kết đắt bằng on demand thì không mua", day, 1000, 1000, 0, 54000)
	check("tải phẳng thì cam kết hết", []int{3, 3, 3, 3}, 600, 1000, 3, 7200)
	check("hòa tiền thì lấy ít cam kết hơn", []int{1, 0}, 500, 1000, 0, 1000)
}
