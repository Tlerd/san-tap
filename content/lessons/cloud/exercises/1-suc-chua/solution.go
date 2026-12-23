package exercise

type Service struct {
	Concurrency int // request cùng lúc mỗi instance
	Min, Max    int // giới hạn số instance
	Pool        int // kết nối database mỗi instance
}

type Result struct {
	InFlight, Instances, Waiting, DBConns int
}

func Plan(s Service, rps, latencyMs, streams int) Result {
	inFlight := (rps*latencyMs+999)/1000 + streams
	n := (inFlight + s.Concurrency - 1) / s.Concurrency
	n = max(s.Min, min(n, s.Max))
	return Result{
		InFlight:  inFlight,
		Instances: n,
		Waiting:   max(0, inFlight-n*s.Concurrency),
		DBConns:   n * s.Pool,
	}
}

func SafeMax(dbMax, reserved, pool, revisions int) int {
	return max(0, (dbMax-reserved)/(pool*revisions))
}
