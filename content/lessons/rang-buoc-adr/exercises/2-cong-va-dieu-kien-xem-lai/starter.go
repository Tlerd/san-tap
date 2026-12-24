package exercise

type Candidate struct {
	Name    string
	Metrics map[string]float64
}

type Trigger struct {
	Metric string
	Above  float64
	Days   int
}

// Bản này cộng mọi số đo lại, lấy tổng nhỏ nhất.
func Choose(gates map[string]float64, priority []string, candidates []Candidate) string {
	best, bestSum := "", 0.0
	for _, c := range candidates {
		sum := 0.0
		for _, v := range c.Metrics {
			sum += v
		}
		if best == "" || sum < bestSum {
			best, bestSum = c.Name, sum
		}
	}
	return best
}

// Bản này nổ ngay khi có một ngày vượt ngưỡng.
func Revisit(triggers []Trigger, days []map[string]float64) (fired, missing []string) {
	for _, tr := range triggers {
		for _, d := range days {
			if d[tr.Metric] > tr.Above {
				fired = append(fired, tr.Metric)
				break
			}
		}
	}
	return fired, missing
}
