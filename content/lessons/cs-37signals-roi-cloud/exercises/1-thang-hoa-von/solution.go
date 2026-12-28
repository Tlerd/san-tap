package exercise

type Plan struct {
	CloudMonthly int // ở lại cloud, mỗi tháng
	Upfront      int // tiền mua máy, trả một lần
	OwnMonthly   int // chạy máy riêng, mỗi tháng
	Overlap      int // số tháng đầu còn trả cả cloud
}

// BreakEven trả tháng hoàn vốn đầu tiên trong horizon tháng.
func BreakEven(p Plan, horizon int) (month int, ok bool) {
	cloud, own := 0, p.Upfront
	for m := 1; m <= horizon; m++ {
		cloud += p.CloudMonthly
		own += p.OwnMonthly
		if m <= p.Overlap {
			own += p.CloudMonthly
		}
		if own <= cloud {
			return m, true
		}
	}
	return 0, false
}
