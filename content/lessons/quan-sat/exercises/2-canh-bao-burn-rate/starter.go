package exercise

type Minute struct {
	Total, Bad int
}

// BurnRate đang lấy trung bình tỉ lệ của từng phút.
func BurnRate(window []Minute, slo float64) float64 {
	sum := 0.0
	for _, m := range window {
		if m.Total > 0 {
			sum += float64(m.Bad) / float64(m.Total)
		}
	}
	if len(window) == 0 {
		return 0
	}
	return sum / float64(len(window)) / (1 - slo)
}

// ShouldPage chỉ nhìn 5 phút gần nhất.
func ShouldPage(history []Minute, slo float64) bool {
	recent := history[max(0, len(history)-5):]
	return BurnRate(recent, slo) >= 14.4
}
