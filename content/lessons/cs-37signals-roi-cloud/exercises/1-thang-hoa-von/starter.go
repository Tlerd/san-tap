package exercise

type Plan struct {
	CloudMonthly int // ở lại cloud, mỗi tháng
	Upfront      int // tiền mua máy, trả một lần
	OwnMonthly   int // chạy máy riêng, mỗi tháng
	Overlap      int // số tháng đầu còn trả cả cloud
}

// BreakEven trả tháng hoàn vốn đầu tiên trong horizon tháng.
func BreakEven(p Plan, horizon int) (month int, ok bool) {
	// TODO: cộng dồn hai phía theo từng tháng
	return 0, false
}
