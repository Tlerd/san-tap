package exercise

import "slices"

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

func Summarize(log []Entry, route string) Stats {
	var s Stats
	var ok []int
	for _, e := range log {
		if e.Route != route {
			continue
		}
		s.Total++
		if e.Status >= 500 {
			s.Errors++
		} else {
			ok = append(ok, e.Ms)
		}
	}
	if s.Total > 0 {
		s.ErrorRate = float64(s.Errors) / float64(s.Total)
	}
	if n := len(ok); n > 0 {
		slices.Sort(ok)
		s.P99 = ok[(99*n+99)/100-1]
	}
	return s
}
