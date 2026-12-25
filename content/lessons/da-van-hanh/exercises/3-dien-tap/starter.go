package exercise

type Minute struct{ Total, Bad int }

func PageAt(history []Minute, slo float64) int {
	// TODO
	return -1
}

func BudgetUsed(history []Minute, slo float64, monthly int) float64 {
	// TODO
	return 0
}

func Verdict(base, canary Minute, slo float64, minRequests int) string {
	// TODO
	return "promote"
}
