package exercise

import (
	"cmp"
	"math"
	"slices"
)

type Hit struct {
	ID    int
	Score float64
}

const k1, b = 1.2, 0.75

func Rank(docs map[int][]string, query []string) []Hit {
	total := 0
	df := map[string]int{}
	for _, words := range docs {
		total += len(words)
		seen := map[string]bool{}
		for _, w := range words {
			if !seen[w] {
				seen[w] = true
				df[w]++
			}
		}
	}
	terms := slices.Compact(slices.Sorted(slices.Values(query)))
	avg := float64(total) / float64(len(docs))
	var hits []Hit
	for id, words := range docs {
		tf := map[string]float64{}
		for _, w := range words {
			tf[w]++
		}
		score := 0.0
		for _, t := range terms {
			if tf[t] == 0 {
				continue
			}
			n := float64(df[t])
			idf := math.Log(1 + (float64(len(docs))-n+0.5)/(n+0.5))
			score += idf * tf[t] * (k1 + 1) / (tf[t] + k1*(1-b+b*float64(len(words))/avg))
		}
		if score > 0 {
			hits = append(hits, Hit{id, score})
		}
	}
	slices.SortFunc(hits, func(x, y Hit) int { return cmp.Or(cmp.Compare(y.Score, x.Score), cmp.Compare(x.ID, y.ID)) })
	return hits
}
