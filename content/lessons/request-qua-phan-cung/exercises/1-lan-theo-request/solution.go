package exercise

import (
	"cmp"
	"slices"
)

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

// Trace mô phỏng các yêu cầu qua mạng, app và pool database.
func Trace(reqs []Req, cfg Config) []Result {
	setup := func(r Req) int {
		if r.NewConn {
			return cfg.DNS + 2*cfg.RTT
		}
		return 0
	}
	ready := make([]int, len(reqs))
	order := make([]int, len(reqs))
	for i, r := range reqs {
		ready[i] = r.Start + setup(r) + cfg.RTT/2 + cfg.AppCPU
		order[i] = i
	}
	slices.SortStableFunc(order, func(a, b int) int { return cmp.Compare(ready[a], ready[b]) })

	free := make([]int, cfg.PoolSize)
	out := make([]Result, len(reqs))
	for _, i := range order {
		k := 0
		for j := range free {
			if free[j] < free[k] {
				k = j
			}
		}
		begin := max(ready[i], free[k])
		free[k] = begin + cfg.DB

		res := Result{Wait: begin - ready[i], Total: begin + cfg.DB + cfg.RTT/2 - reqs[i].Start, Slowest: "network"}
		best := setup(reqs[i]) + cfg.RTT
		for _, p := range []struct {
			name string
			ms   int
		}{{"app", cfg.AppCPU}, {"pool", res.Wait}, {"db", cfg.DB}} {
			if p.ms > best {
				res.Slowest, best = p.name, p.ms
			}
		}
		out[i] = res
	}
	return out
}
