package exercise

const (
	Running      = "running"
	Compensating = "compensating"
	Completed    = "completed"
	Cancelled    = "cancelled"
)

type Step struct {
	Name     string
	Do, Undo func(id string) error
}

type State struct {
	Status string
	Done   int
}

type Store interface {
	Load(id string) (State, error)
	Save(id string, s State) error
}

type Saga struct {
	Steps []Step
	Store Store
}

// Bản này chạy thẳng: không lưu gì, không bù gì.
func (s *Saga) Run(id string) (string, error) {
	for _, step := range s.Steps {
		if err := step.Do(id); err != nil {
			return Cancelled, err
		}
	}
	return Completed, nil
}
