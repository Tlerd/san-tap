package exercise

type Minute struct {
	Total, Bad int
}

// Decide hiện chỉ nhìn 5 phút gần nhất.
func Decide(history []Minute, slo float64) string {
	bad, total := 0, 0
	for _, m := range history[max(0, len(history)-5):] {
		bad += m.Bad
		total += m.Total
	}
	if total > 0 && float64(bad)/float64(total) > 1-slo {
		return "page"
	}
	return ""
}
