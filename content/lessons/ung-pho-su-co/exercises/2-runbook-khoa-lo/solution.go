package exercise

import (
	"errors"
	"fmt"
)

type Step struct {
	Name string
	Kind string // "evidence", "contain", "destructive", "notify"
	Do   func() error
}

func Run(steps []Step, done map[string]bool, record func(name, status string)) error {
	var errs []error
	noEvidence := false
	for _, s := range steps {
		if done[s.Name] {
			continue
		}
		if s.Kind == "destructive" && noEvidence {
			record(s.Name, "skipped")
			errs = append(errs, fmt.Errorf("%s: chưa có bằng chứng", s.Name))
			continue
		}
		if err := s.Do(); err != nil {
			record(s.Name, "failed")
			errs = append(errs, fmt.Errorf("%s: %w", s.Name, err))
			noEvidence = noEvidence || s.Kind == "evidence"
			continue
		}
		done[s.Name] = true
		record(s.Name, "ok")
	}
	return errors.Join(errs...)
}
