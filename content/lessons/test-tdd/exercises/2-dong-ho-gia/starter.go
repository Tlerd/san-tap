package exercise

import "time"

type Request struct {
	ID       string
	Deadline time.Time
}

type Repo interface {
	Pending() ([]Request, error)
	Expire(id string) (bool, error)
}

type Notifier interface {
	Notify(id string) error
}

type Job struct {
	Now      func() time.Time
	Repo     Repo
	Notifier Notifier
}

func (j Job) Run() (int, error) {
	list, err := j.Repo.Pending()
	if err != nil {
		return 0, err
	}
	n := 0
	for _, r := range list {
		if r.Deadline.Before(time.Now()) {
			j.Notifier.Notify(r.ID)
			j.Repo.Expire(r.ID)
			n++
		}
	}
	return n, nil
}
