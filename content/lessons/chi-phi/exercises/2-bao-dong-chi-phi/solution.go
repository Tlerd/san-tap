package exercise

import "slices"

func median(xs []int) int {
	s := slices.Clone(xs)
	slices.Sort(s)
	m := len(s) / 2
	if len(s)%2 == 1 {
		return s[m]
	}
	return (s[m-1] + s[m]) / 2
}

func Alerts(daily []int, budget, days int) []string {
	n := len(daily)
	if n == 0 {
		return nil
	}
	total := 0
	for _, v := range daily {
		total += v
	}
	var out []string
	if total > budget {
		out = append(out, "over")
	} else if total+(days-n)*median(daily[max(0, n-7):]) > budget {
		out = append(out, "forecast")
	}
	if n >= 8 && daily[n-1] > 2*median(daily[n-8:n-1]) {
		out = append(out, "spike")
	}
	return out
}
