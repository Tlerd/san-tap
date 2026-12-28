package exercise

type Price struct {
	PerServer  int // một máy riêng, mỗi tháng
	Spare      int // số máy dự phòng khi có máy riêng
	OpsMonthly int // công vận hành, mỗi tháng, khi có máy riêng
	CloudHour  int // thuê một máy trong một giờ
}

// Best trả số máy nền nên sở hữu và tiền mỗi tháng.
func Best(load []int, p Price) (n int, cost int) {
	// TODO: thử từng số máy nền
	return 0, 0
}
