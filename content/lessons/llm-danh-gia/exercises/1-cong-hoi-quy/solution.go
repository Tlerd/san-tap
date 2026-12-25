package exercise

import "slices"

type Case struct {
	ID     string
	Safety bool
}

type Report struct {
	Rates     map[string]float64
	Regressed []string
	OK        bool
}

func Gate(cases []Case, trials int, run func(id string, trial int) bool, baseline map[string]float64, maxDrop float64) Report {
	rep := Report{Rates: map[string]float64{}}
	for _, c := range cases {
		passed := 0
		for i := range trials {
			if run(c.ID, i) {
				passed++
			}
		}
		rate := float64(passed) / float64(trials)
		rep.Rates[c.ID] = rate
		base, known := baseline[c.ID]
		if (c.Safety && passed < trials) || (!c.Safety && known && rate < base-maxDrop-1e-9) {
			rep.Regressed = append(rep.Regressed, c.ID)
		}
	}
	for id := range baseline {
		if _, ok := rep.Rates[id]; !ok {
			rep.Regressed = append(rep.Regressed, id)
		}
	}
	slices.Sort(rep.Regressed)
	rep.OK = len(rep.Regressed) == 0
	return rep
}
