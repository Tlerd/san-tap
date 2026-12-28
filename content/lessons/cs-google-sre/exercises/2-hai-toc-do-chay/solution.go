package exercise

type Minute struct {
	Total, Bad int
}

func burn(history []Minute, n int, slo float64) float64 {
	bad, total := 0, 0
	for _, m := range history[max(0, len(history)-n):] {
		bad += m.Bad
		total += m.Total
	}
	if total == 0 {
		return 0
	}
	return float64(bad) / float64(total) / (1 - slo)
}

var rules = []struct {
	long, short int
	limit       float64
	result      string
}{
	{60, 5, 14.4, "page"},
	{360, 30, 6, "page"},
	{4320, 360, 1, "ticket"},
}

func Decide(history []Minute, slo float64) string {
	for _, r := range rules {
		if burn(history, r.long, slo) >= r.limit && burn(history, r.short, slo) >= r.limit {
			return r.result
		}
	}
	return ""
}
