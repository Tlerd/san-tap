package exercise

type Req struct {
	Start   int
	NewConn bool
}

type Config struct {
	RTT, DNS, AppCPU, DB, PoolSize int
}

type Result struct {
	Total, Wait int
	Slowest     string
}

// Trace hiện coi như không ai phải chờ ai.
func Trace(reqs []Req, cfg Config) []Result {
	var out []Result
	for range reqs {
		out = append(out, Result{Total: cfg.RTT + cfg.AppCPU + cfg.DB, Slowest: "db"})
	}
	return out
}
