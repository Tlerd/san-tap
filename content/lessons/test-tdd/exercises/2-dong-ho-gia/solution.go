package exercise

import (
	"errors"
	"log"
	"time"
)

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
	now := j.Now()
	list, err := j.Repo.Pending()
	if err != nil {
		return 0, err
	}
	n := 0
	var errs []error
	for _, r := range list {
		if !r.Deadline.Before(now) {
			continue
		}
		changed, err := j.Repo.Expire(r.ID)
		if err != nil {
			errs = append(errs, err)
			continue
		}
		if !changed {
			continue
		}
		n++
		if err := j.Notifier.Notify(r.ID); err != nil {
			log.Printf("báo tin %s lỗi: %v", r.ID, err)
		}
	}
	return n, errors.Join(errs...)
}
