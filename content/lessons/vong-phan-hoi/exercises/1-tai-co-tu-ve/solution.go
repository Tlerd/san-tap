package exercise

import "math"

type Config struct {
	Capacity float64
	Retries  int
	Budget   float64
}

func Settle(cfg Config, load, start float64) float64 {
	offered := start
	for range 2000 {
		f := 0.0
		if offered > cfg.Capacity {
			r := cfg.Capacity / offered
			f = 1 - r*r
		}
		share, extra := load, 0.0
		for range cfg.Retries {
			share *= f
			extra += share
		}
		if cfg.Budget >= 0 {
			extra = math.Min(extra, cfg.Budget*load)
		}
		offered = load + extra
	}
	return offered
}

func HiddenCapacity(cfg Config) int {
	best := 0
	for l := 1; l <= int(cfg.Capacity); l++ {
		load := float64(l)
		if math.Abs(Settle(cfg, load, 10*cfg.Capacity)-load) >= 0.5 {
			break
		}
		best = l
	}
	return best
}
