package exercise

type Step struct {
	Name string
	Kind string // "evidence", "contain", "destructive", "notify"
	Do   func() error
}

func Run(steps []Step, done map[string]bool, record func(name, status string)) error {
	for _, s := range steps {
		if err := s.Do(); err != nil {
			return err
		}
		done[s.Name] = true
	}
	return nil
}
