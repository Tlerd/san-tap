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

func (s *Saga) Run(id string) (string, error) {
	st, err := s.Store.Load(id)
	if err != nil {
		return st.Status, err
	}
	if st.Status == "" {
		st.Status = Running
	}
	for {
		switch st.Status {
		case Running:
			if st.Done == len(s.Steps) {
				st.Status = Completed
			} else if err := s.Steps[st.Done].Do(id); err != nil {
				st.Status = Compensating
			} else {
				st.Done++
			}
		case Compensating:
			if st.Done == 0 {
				st.Status = Cancelled
			} else if err := s.Steps[st.Done-1].Undo(id); err != nil {
				return Compensating, err
			} else {
				st.Done--
			}
		default:
			return st.Status, nil
		}
		if err := s.Store.Save(id, st); err != nil {
			return st.Status, err
		}
	}
}
