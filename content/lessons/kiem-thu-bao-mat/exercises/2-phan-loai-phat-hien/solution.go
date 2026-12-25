package exercise

import (
	"slices"
	"strings"
	"time"
)

type Finding struct {
	ID        string
	Score     float64 // điểm CVSS
	Reachable bool
}

type Ignore struct {
	ID, Reason string
	Until      time.Time
}

func Severity(score float64) string {
	switch {
	case score <= 0:
		return "none"
	case score < 4:
		return "low"
	case score < 7:
		return "medium"
	case score < 9:
		return "high"
	}
	return "critical"
}

func Gate(findings []Finding, ignores []Ignore, today time.Time) (block, warn []string) {
	skip := map[string]bool{}
	for _, ig := range ignores {
		if strings.TrimSpace(ig.Reason) != "" && today.Before(ig.Until) {
			skip[ig.ID] = true
		}
	}
	for _, f := range findings {
		if skip[f.ID] {
			continue
		}
		if f.Reachable && f.Score >= 7 {
			block = append(block, f.ID)
		} else {
			warn = append(warn, f.ID)
		}
	}
	slices.Sort(block)
	slices.Sort(warn)
	return block, warn
}
