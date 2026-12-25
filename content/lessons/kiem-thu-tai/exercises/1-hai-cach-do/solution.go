package exercise

import (
	"math"
	"slices"
	"time"
)

// Measure mô phỏng một kết nối gửi theo lịch.
func Measure(interval time.Duration, service []time.Duration) (fromSend, fromPlan []time.Duration) {
	var free time.Duration
	for i, s := range service {
		planned := time.Duration(i) * interval
		sent := max(planned, free)
		free = sent + s
		fromSend = append(fromSend, free-sent)
		fromPlan = append(fromPlan, free-planned)
	}
	return fromSend, fromPlan
}

// Percentile theo hạng gần nhất, p trong (0, 100].
func Percentile(values []time.Duration, p float64) time.Duration {
	if len(values) == 0 {
		return 0
	}
	s := slices.Clone(values)
	slices.Sort(s)
	i := int(math.Ceil(p/100*float64(len(s)))) - 1
	return s[max(i, 0)]
}
