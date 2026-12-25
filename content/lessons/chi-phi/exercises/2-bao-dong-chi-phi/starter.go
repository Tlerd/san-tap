package exercise

func Alerts(daily []int, budget, days int) []string {
	total := 0
	for _, v := range daily {
		total += v
	}
	if total > budget {
		return []string{"over"}
	}
	return nil
}
