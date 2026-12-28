package exercise

type Sample struct {
	Requests, Success int
}

type Rule struct {
	MinRequests   int
	MaxDrop       float64 // ví dụ 0.02 là 2 điểm phần trăm
	AbortFailures int
}

// Judge hiện chỉ so nhóm thí nghiệm với một mốc cố định.
func Judge(rule Rule, control, experiment Sample) string {
	if float64(experiment.Success)/float64(experiment.Requests) < 0.95 {
		return "disproved"
	}
	return "holds"
}
