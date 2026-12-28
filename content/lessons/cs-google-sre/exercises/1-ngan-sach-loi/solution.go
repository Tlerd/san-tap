package exercise

type Day struct {
	Total, Bad int
}

func sum(days []Day) (total, bad int) {
	for _, d := range days[max(0, len(days)-28):] {
		total += d.Total
		bad += d.Bad
	}
	return total, bad
}

func BudgetLeft(days []Day, slo float64) float64 {
	total, bad := sum(days)
	if total == 0 {
		return 1
	}
	return 1 - float64(bad)/(float64(total)*(1-slo))
}

func CanRelease(days []Day, slo float64, change string) bool {
	return change == "p0" || change == "security" || BudgetLeft(days, slo) >= 0
}

func NeedsPostmortem(days []Day, slo float64, incidentBad int) bool {
	total, _ := sum(days)
	return float64(incidentBad) > 0.2*float64(total)*(1-slo)
}
