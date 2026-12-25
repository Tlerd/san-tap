package exercise

import (
	"cmp"
	"slices"
)

type Hit struct {
	ID    int
	Score float64
}

// Rank đang đếm thô số lần xuất hiện.
func Rank(docs map[int][]string, query []string) []Hit {
	var hits []Hit
	for id, words := range docs {
		score := 0.0
		for _, w := range words {
			if slices.Contains(query, w) {
				score++
			}
		}
		if score > 0 {
			hits = append(hits, Hit{id, score})
		}
	}
	slices.SortFunc(hits, func(a, b Hit) int { return cmp.Or(cmp.Compare(b.Score, a.Score), cmp.Compare(a.ID, b.ID)) })
	return hits
}
