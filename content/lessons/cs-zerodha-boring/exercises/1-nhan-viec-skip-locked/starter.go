package exercise

type Queue struct {
	order []int
}

func New(ids ...int) *Queue {
	return &Queue{order: ids}
}

func (q *Queue) Claim(worker string) (int, bool) {
	if len(q.order) == 0 {
		return 0, false
	}
	return q.order[0], true // TODO: ai cũng nhận cùng một việc
}

func (q *Queue) Commit(worker string, id int) bool {
	return false // TODO
}

func (q *Queue) Rollback(worker string, id int) bool {
	return false // TODO
}
