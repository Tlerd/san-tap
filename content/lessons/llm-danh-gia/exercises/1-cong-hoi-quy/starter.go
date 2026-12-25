package exercise

type Case struct {
	ID     string
	Safety bool
}

type Report struct {
	Rates     map[string]float64
	Regressed []string
	OK        bool
}

// Gate hiện chỉ so điểm trung bình.
func Gate(cases []Case, trials int, run func(id string, trial int) bool, baseline map[string]float64, maxDrop float64) Report {
	rep := Report{Rates: map[string]float64{}}
	sum, base := 0.0, 0.0
	for _, c := range cases {
		passed := 0
		for i := range trials {
			if run(c.ID, i) {
				passed++
			}
		}
		rep.Rates[c.ID] = float64(passed) / float64(trials)
		sum += rep.Rates[c.ID]
		base += baseline[c.ID]
	}
	rep.OK = sum >= base-maxDrop*float64(len(cases))
	return rep
}
