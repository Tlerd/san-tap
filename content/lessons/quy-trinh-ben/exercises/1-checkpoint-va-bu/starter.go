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
	for _, name := range []string{"hold", "charge", "confirm"} {
		if s.Load(name).Status == "done" {
			continue
		}
		id, err := p.Do(name, runID+":"+name)
		if err != nil {
			p.Do("refund", runID+":refund")
			p.Do("release", runID+":release")
			return err
		}
		if err := s.Save(name, Record{Status: "done", Output: id}); err != nil {
			return err
		}
	}
	return nil
}
