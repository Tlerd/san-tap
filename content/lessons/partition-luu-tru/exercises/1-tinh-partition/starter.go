package exercise

// Partitions trả số partition tối thiểu cho tải đỉnh.
func Partitions(peakPerSec, msPerMsg, headroomPct int) int {
	return peakPerSec * msPerMsg / 1000
}

// DrainSeconds trả số giây để xả hết hàng tồn.
func DrainSeconds(lag []int, consumers, msPerMsg, arrivePerSec int) (int, bool) {
	total := 0
	for _, n := range lag {
		total += n
	}
	spare := consumers*1000/msPerMsg - arrivePerSec
	if spare <= 0 {
		return 0, false
	}
	return total / spare, true
}
