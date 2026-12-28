package exercise

import (
	"slices"
	"sync"
)

type Queue struct {
	mu    sync.Mutex
	order []int
	owner map[int]string
}

func New(ids ...int) *Queue {
	return &Queue{order: slices.Clone(ids), owner: map[int]string{}}
}

func (q *Queue) Claim(worker string) (int, bool) {
	q.mu.Lock()
	defer q.mu.Unlock()
	for _, id := range q.order {
		if _, held := q.owner[id]; !held {
			q.owner[id] = worker
			return id, true
		}
	}
	return 0, false
}

func (q *Queue) Commit(worker string, id int) bool {
	q.mu.Lock()
	defer q.mu.Unlock()
	if w, held := q.owner[id]; !held || w != worker {
		return false
	}
	delete(q.owner, id)
	q.order = slices.DeleteFunc(q.order, func(x int) bool { return x == id })
	return true
}

func (q *Queue) Rollback(worker string, id int) bool {
	q.mu.Lock()
	defer q.mu.Unlock()
	if w, held := q.owner[id]; !held || w != worker {
		return false
	}
	delete(q.owner, id)
	return true
}
