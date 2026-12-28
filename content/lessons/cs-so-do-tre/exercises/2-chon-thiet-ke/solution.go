package exercise

import "time"

type Call struct {
	After []int // chỉ số các lời gọi phải xong trước
	Work  time.Duration
}

type Design struct {
	Name  string
	Calls []Call
}

// Latency trả thời gian từ lúc bắt đầu tới khi mọi lời gọi xong.
func Latency(d Design, rtt time.Duration) time.Duration {
	done := make([]time.Duration, len(d.Calls))
	var end time.Duration
	for i, c := range d.Calls {
		var start time.Duration
		for _, j := range c.After {
			start = max(start, done[j])
		}
		done[i] = start + rtt + c.Work
		end = max(end, done[i])
	}
	return end
}

// Pick trả tên thiết kế nên chọn.
func Pick(designs []Design, rtt time.Duration) string {
	best := designs[0]
	bt := Latency(best, rtt)
	for _, d := range designs[1:] {
		t := Latency(d, rtt)
		if t < bt || (t == bt && len(d.Calls) < len(best.Calls)) {
			best, bt = d, t
		}
	}
	return best.Name
}
