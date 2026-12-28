package exercise

type Sample struct {
	Requests, Success int
}

type Rule struct {
	MinRequests   int
	MaxDrop       float64 // ví dụ 0.02 là 2 điểm phần trăm
	AbortFailures int
}

func rate(s Sample) float64 { return float64(s.Success) / float64(s.Requests) }

func Judge(rule Rule, control, experiment Sample) string {
	switch {
	case experiment.Requests-experiment.Success >= rule.AbortFailures:
		return "abort"
	case control.Requests < rule.MinRequests || experiment.Requests < rule.MinRequests:
		return "inconclusive"
	case rate(control)-rate(experiment) > rule.MaxDrop:
		return "disproved"
	}
	return "holds"
}
