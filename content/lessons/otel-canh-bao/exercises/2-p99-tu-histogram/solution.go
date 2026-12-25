package exercise

import (
	"math"
	"slices"
)

type Bucket struct {
	Le    float64 // ranh giới trên, giây
	Count float64 // cộng dồn
}

func Quantile(q float64, pods ...[]Bucket) float64 {
	if len(pods) == 0 {
		return math.NaN()
	}
	sum := slices.Clone(pods[0])
	for _, p := range pods[1:] {
		for i := range sum {
			sum[i].Count += p[i].Count
		}
	}
	total := sum[len(sum)-1].Count
	if total == 0 {
		return math.NaN()
	}
	rank := q * total
	i := 0
	for sum[i].Count < rank {
		i++
	}
	if math.IsInf(sum[i].Le, 1) {
		return sum[i-1].Le
	}
	lo, below := 0.0, 0.0
	if i > 0 {
		lo, below = sum[i-1].Le, sum[i-1].Count
	}
	if sum[i].Count == below {
		return lo
	}
	return lo + (sum[i].Le-lo)*(rank-below)/(sum[i].Count-below)
}
