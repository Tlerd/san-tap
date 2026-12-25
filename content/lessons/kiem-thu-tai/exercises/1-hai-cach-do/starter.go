package exercise

import "time"

// Measure mô phỏng một kết nối gửi theo lịch.
func Measure(interval time.Duration, service []time.Duration) (fromSend, fromPlan []time.Duration) {
	for _, s := range service {
		fromSend = append(fromSend, s)
		fromPlan = append(fromPlan, s)
	}
	return fromSend, fromPlan
}

// Percentile theo hạng gần nhất, p trong (0, 100].
func Percentile(values []time.Duration, p float64) time.Duration {
	return 0
}
