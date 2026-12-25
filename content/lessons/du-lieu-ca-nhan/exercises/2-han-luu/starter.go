package exercise

import "time"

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
		if now.Sub(r.EndedAt) > keep[r.Purpose] {
			out = append(out, r.ID)
		}
	}
	return out, nil
}
