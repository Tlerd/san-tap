package exercise

import (
	"errors"
	"slices"
	"time"
)

var ErrFull = errors.New("hàng đợi đầy")

type Job struct {
	ID       string
	Prio     int
	Deadline time.Time
}

type Queue struct {
	capacity int
	items    []Job
}

func NewQueue(capacity int) *Queue { return &Queue{capacity: capacity} }

func (q *Queue) expire(now time.Time) (dropped []Job) {
	q.items = slices.DeleteFunc(q.items, func(j Job) bool {
		if now.Before(j.Deadline) {
			return false
		}
		dropped = append(dropped, j)
		return true
	})
	return dropped
}

func (q *Queue) Push(job Job, now time.Time) (dropped []Job, err error) {
	dropped = q.expire(now)
	if len(q.items) >= q.capacity {
		victim := 0
		for i, j := range q.items {
			if j.Prio <= q.items[victim].Prio {
				victim = i
			}
		}
		if q.items[victim].Prio >= job.Prio {
			return dropped, ErrFull
		}
		dropped = append(dropped, q.items[victim])
		q.items = slices.Delete(q.items, victim, victim+1)
	}
	q.items = append(q.items, job)
	return dropped, nil
}

func (q *Queue) Pop(now time.Time) (job Job, dropped []Job, ok bool) {
	dropped = q.expire(now)
	if len(q.items) == 0 {
		return Job{}, dropped, false
	}
	best := 0
	for i, j := range q.items {
		if j.Prio > q.items[best].Prio {
			best = i
		}
	}
	job = q.items[best]
	q.items = slices.Delete(q.items, best, best+1)
	return job, dropped, true
}
