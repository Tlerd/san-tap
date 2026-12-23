package exercise

type Minute struct {
	Total, Bad int
}

func BurnRate(window []Minute, slo float64) float64 {
	total, bad := 0, 0
	for _, m := range window {
		total += m.Total
		bad += m.Bad
	}
	if total == 0 {
		return 0
	}
	return float64(bad) / float64(total) / (1 - slo)
}

func ShouldPage(history []Minute, slo float64) bool {
	last := func(n int) []Minute { return history[max(0, len(history)-n):] }
	return BurnRate(last(60), slo) >= 14.4 && BurnRate(last(5), slo) >= 14.4
}
