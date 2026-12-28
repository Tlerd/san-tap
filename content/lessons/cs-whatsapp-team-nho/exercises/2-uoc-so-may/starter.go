package exercise

type Load struct {
	Conns, Msgs int
}

// Servers trả số máy cần cho tải đỉnh.
func Servers(peak, one Load, pct, spare int) int {
	return peak.Conns / one.Conns // TODO
}
