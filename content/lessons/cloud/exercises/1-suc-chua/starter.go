package exercise

type Service struct {
	Concurrency int // request cùng lúc mỗi instance
	Min, Max    int // giới hạn số instance
	Pool        int // kết nối database mỗi instance
}

type Result struct {
	InFlight, Instances, Waiting, DBConns int
}

// Plan đang làm tròn xuống và quên kết nối mở lâu.
func Plan(s Service, rps, latencyMs, streams int) Result {
	inFlight := rps * latencyMs / 1000
	n := inFlight / s.Concurrency
	return Result{InFlight: inFlight, Instances: n, DBConns: n * s.Pool}
}

func SafeMax(dbMax, reserved, pool, revisions int) int {
	return dbMax / pool
}
