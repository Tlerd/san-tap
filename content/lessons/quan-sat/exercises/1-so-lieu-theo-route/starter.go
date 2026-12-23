package exercise

type Entry struct {
	Route  string
	Status int
	Ms     int
}

type Stats struct {
	Total, Errors int
	ErrorRate     float64
	P99           int
}

// Summarize đang gộp mọi route và lấy trung bình thay cho p99.
func Summarize(log []Entry, route string) Stats {
	var s Stats
	sum := 0
	for _, e := range log {
		s.Total++
		sum += e.Ms
		if e.Status >= 400 {
			s.Errors++
		}
	}
	if s.Total > 0 {
		s.ErrorRate = float64(s.Errors) / float64(s.Total)
		s.P99 = sum / s.Total
	}
	return s
}
