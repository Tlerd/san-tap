package exercise

import "errors"

var (
	ErrRejected = errors.New("đối tác từ chối hẳn")
	ErrTimeout  = errors.New("không biết kết quả")
)

type Record struct {
	Status string // "", "started", "done", "rejected"
	Output string
}

type Store interface {
	Load(step string) Record
	Save(step string, r Record) error
}

type Partner interface {
	Do(step, key string) (id string, err error)
	Find(step, key string) (id string, found bool, err error)
}

func Run(s Store, p Partner, runID string) error {
	step := func(name string) error {
		key := runID + ":" + name
		switch s.Load(name).Status {
		case "done":
			return nil
		case "rejected":
			return ErrRejected
		case "started":
			id, found, err := p.Find(name, key)
			if err != nil {
				return err
			}
			if found {
				return s.Save(name, Record{Status: "done", Output: id})
			}
		default:
			if err := s.Save(name, Record{Status: "started"}); err != nil {
				return err
			}
		}
		id, err := p.Do(name, key)
		if errors.Is(err, ErrRejected) {
			if serr := s.Save(name, Record{Status: "rejected"}); serr != nil {
				return serr
			}
		}
		if err != nil {
			return err
		}
		return s.Save(name, Record{Status: "done", Output: id})
	}

	for _, name := range []string{"hold", "charge", "confirm"} {
		err := step(name)
		if name == "confirm" && errors.Is(err, ErrRejected) {
			for _, undo := range []string{"refund", "release"} {
				if uerr := step(undo); uerr != nil {
					return uerr
				}
			}
		}
		if err != nil {
			return err
		}
	}
	return nil
}
