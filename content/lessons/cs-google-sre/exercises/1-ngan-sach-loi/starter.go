package exercise

type Day struct {
	Total, Bad int
}

// BudgetLeft hiện tính trên toàn bộ lịch sử.
func BudgetLeft(days []Day, slo float64) float64 {
	return 1
}

func CanRelease(days []Day, slo float64, change string) bool {
	return true
}

func NeedsPostmortem(days []Day, slo float64, incidentBad int) bool {
	return false
}
