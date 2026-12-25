package exercise

import "time"

type Finding struct {
	ID        string
	Score     float64 // điểm CVSS
	Reachable bool
}

type Ignore struct {
	ID, Reason string
	Until      time.Time
}

func Severity(score float64) string { return "high" }

// Gate hiện bỏ qua mọi thứ nằm trong danh sách, mãi mãi.
func Gate(findings []Finding, ignores []Ignore, today time.Time) (block, warn []string) {
	skip := map[string]bool{}
	for _, ig := range ignores {
		skip[ig.ID] = true
	}
	for _, f := range findings {
		if !skip[f.ID] {
			block = append(block, f.ID)
		}
	}
	return block, warn
}
