package exercise

type Load struct {
	Conns, Msgs int
}

func need(peak, per, pct int) int {
	usable := per * pct / 100
	return (peak + usable - 1) / usable
}

// Servers trả số máy cần cho tải đỉnh.
func Servers(peak, one Load, pct, spare int) int {
	return max(need(peak.Conns, one.Conns, pct), need(peak.Msgs, one.Msgs, pct)) + spare
}
