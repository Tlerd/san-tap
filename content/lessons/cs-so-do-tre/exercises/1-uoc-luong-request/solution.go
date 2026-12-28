package exercise

import (
	"fmt"
	"maps"
	"slices"
	"time"
)

// Cỡ độ lớn, số ví dụ.
var cost = map[string]time.Duration{
	"ram":  100 * time.Nanosecond,
	"ssd":  100 * time.Microsecond,
	"dc":   500 * time.Microsecond,
	"disk": 10 * time.Millisecond,
	"wan":  150 * time.Millisecond,
}

type Op struct {
	Kind     string
	Count    int
	Parallel bool
}

// Estimate trả tổng thời gian và loại thao tác tốn nhất.
func Estimate(ops []Op) (total time.Duration, top string, err error) {
	by := map[string]time.Duration{}
	for _, op := range ops {
		c, ok := cost[op.Kind]
		if !ok {
			return 0, "", fmt.Errorf("loại thao tác lạ: %q", op.Kind)
		}
		n := op.Count
		if op.Parallel {
			n = min(n, 1)
		}
		d := time.Duration(n) * c
		by[op.Kind] += d
		total += d
	}
	var best time.Duration
	for _, k := range slices.Sorted(maps.Keys(by)) {
		if by[k] > best {
			top, best = k, by[k]
		}
	}
	return total, top, nil
}
