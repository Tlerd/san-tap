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
	// TODO
	return 0
}

// Pick trả tên thiết kế nên chọn.
func Pick(designs []Design, rtt time.Duration) string {
	// TODO
	return ""
}
