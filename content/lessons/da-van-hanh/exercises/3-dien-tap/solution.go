package exercise

type Minute struct{ Total, Bad int }

func rate(m Minute) float64 {
	if m.Total == 0 {
		return 0
	}
	return float64(m.Bad) / float64(m.Total)
}

func sum(history []Minute) (s Minute) {
	for _, m := range history {
		s.Total += m.Total
		s.Bad += m.Bad
	}
	return s
}

func burn(history []Minute, window int, slo float64) float64 {
	return rate(sum(history[max(0, len(history)-window):])) / (1 - slo)
}

func PageAt(history []Minute, slo float64) int {
	for i := range history {
		seen := history[:i+1]
		fast := burn(seen, 60, slo) >= 14.4 && burn(seen, 5, slo) >= 14.4
		slow := burn(seen, 360, slo) >= 6 && burn(seen, 30, slo) >= 6
		if fast || slow {
			return i
		}
	}
	return -1
}

func BudgetUsed(history []Minute, slo float64, monthly int) float64 {
	return float64(sum(history).Bad) / (float64(monthly) * (1 - slo))
}

func Verdict(base, canary Minute, slo float64, minRequests int) string {
	allowed := 1 - slo
	c := rate(canary)
	switch {
	case canary.Total < minRequests:
		return "wait"
	case c > allowed && c > 2*rate(base):
		return "rollback"
	case c > 14.4*allowed:
		return "incident"
	}
	return "promote"
}
