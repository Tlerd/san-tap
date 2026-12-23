package exercise

import "errors"

var ErrNoBackend = errors.New("không còn backend nào nhận việc")

type Balancer struct {
	ids  []string
	next int
}

func NewBalancer(ids ...string) *Balancer {
	return &Balancer{ids: ids}
}

// Bản này chỉ chia lần lượt: không biết ai đang bận, ai đã chết.
func (b *Balancer) Acquire() (string, func(), error) {
	if len(b.ids) == 0 {
		return "", nil, ErrNoBackend
	}
	id := b.ids[b.next%len(b.ids)]
	b.next++
	return id, func() {}, nil
}

func (b *Balancer) Report(id string, ok bool) {
	// TODO: loại và nhận lại backend theo kết quả health check.
}
