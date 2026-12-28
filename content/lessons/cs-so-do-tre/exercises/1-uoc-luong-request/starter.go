package exercise

import "time"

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
	// TODO
	return 0, "", nil
}
