package exercise

func ceilDiv(a, b int) int { return (a + b - 1) / b }

// Partitions trả số partition tối thiểu cho tải đỉnh.
func Partitions(peakPerSec, msPerMsg, headroomPct int) int {
	return max(1, ceilDiv(peakPerSec*msPerMsg*headroomPct, 100_000))
}

// DrainSeconds trả số giây để xả hết hàng tồn.
func DrainSeconds(lag []int, consumers, msPerMsg, arrivePerSec int) (int, bool) {
	if consumers < 1 {
		return 0, false
	}
	p := len(lag)
	worst := 0
	for c := 0; c < consumers && c < p; c++ {
		sum, k := 0, 0
		for i := c; i < p; i += consumers {
			sum += lag[i]
			k++
		}
		spare := 1000*p - k*arrivePerSec*msPerMsg
		if spare < 0 || (spare == 0 && sum > 0) {
			return 0, false
		}
		if sum > 0 {
			worst = max(worst, ceilDiv(sum*msPerMsg*p, spare))
		}
	}
	return worst, true
}
