package exercise

import "slices"

type Price struct {
	PerServer  int // một máy riêng, mỗi tháng
	Spare      int // số máy dự phòng khi có máy riêng
	OpsMonthly int // công vận hành, mỗi tháng, khi có máy riêng
	CloudHour  int // thuê một máy trong một giờ
}

func monthly(load []int, p Price, n int) int {
	extra := 0
	for _, x := range load {
		extra += max(0, x-n)
	}
	total := extra * p.CloudHour * 30
	if n > 0 {
		total += (n+p.Spare)*p.PerServer + p.OpsMonthly
	}
	return total
}

// Best trả số máy nền nên sở hữu và tiền mỗi tháng.
func Best(load []int, p Price) (n int, cost int) {
	cost = monthly(load, p, 0)
	for i := 1; i <= slices.Max(load); i++ {
		if c := monthly(load, p, i); c < cost {
			n, cost = i, c
		}
	}
	return n, cost
}
