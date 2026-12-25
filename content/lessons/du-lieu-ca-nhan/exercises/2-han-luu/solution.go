package exercise

import (
	"fmt"
	"slices"
	"time"
)

type Record struct {
	ID         int
	CustomerID int
	Purpose    string
	EndedAt    time.Time // không: mục đích còn hiệu lực
	Hold       bool
}

func Due(records []Record, keep map[string]time.Duration, erased map[int]bool, now time.Time) ([]int, error) {
	var out []int
	for _, r := range records {
		limit, ok := keep[r.Purpose]
		if !ok {
			return nil, fmt.Errorf("không có thời hạn cho mục đích %q", r.Purpose)
		}
		if r.Hold {
			continue
		}
		if erased[r.CustomerID] || (!r.EndedAt.IsZero() && now.Sub(r.EndedAt) >= limit) {
			out = append(out, r.ID)
		}
	}
	slices.Sort(out)
	return out, nil
}
