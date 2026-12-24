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

func passes(gates, m map[string]float64) bool {
	for name, limit := range gates {
		if v, ok := m[name]; !ok || v > limit {
			return false
		}
	}
	return true
}

func better(priority []string, a, b map[string]float64) bool {
	for _, name := range priority {
		if a[name] != b[name] {
			return a[name] < b[name]
		}
	}
	return false
}

func Choose(gates map[string]float64, priority []string, candidates []Candidate) string {
	var best *Candidate
	for i, c := range candidates {
		if passes(gates, c.Metrics) && (best == nil || better(priority, c.Metrics, best.Metrics)) {
			best = &candidates[i]
		}
	}
	if best == nil {
		return ""
	}
	return best.Name
}

func Revisit(triggers []Trigger, days []map[string]float64) (fired, missing []string) {
	for _, tr := range triggers {
		if len(days) < tr.Days {
			continue
		}
		above, gap := true, false
		for _, d := range days[len(days)-tr.Days:] {
			v, ok := d[tr.Metric]
			gap = gap || !ok
			above = above && ok && v > tr.Above
		}
		if gap {
			missing = append(missing, tr.Metric)
		}
		if above {
			fired = append(fired, tr.Metric)
		}
	}
	return fired, missing
}
