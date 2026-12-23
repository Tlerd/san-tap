package exercise

import (
	"errors"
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

// Bản này là hàng FIFO không chặn: nhận tất cả, làm cả việc đã hết hạn.
func (q *Queue) Push(job Job, now time.Time) (dropped []Job, err error) {
	q.items = append(q.items, job)
	return nil, nil
}

func (q *Queue) Pop(now time.Time) (job Job, dropped []Job, ok bool) {
	if len(q.items) == 0 {
		return Job{}, nil, false
	}
	job, q.items = q.items[0], q.items[1:]
	return job, nil, true
}
