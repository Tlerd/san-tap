package exercise

import "errors"

var ErrNotFound = errors.New("không tìm thấy sân")

type Court struct {
	ID   int
	Name string
}

type Fetch func(ids []int) ([]Court, error)

type result struct {
	court Court
	err   error
}

type Loader struct {
	fetch   Fetch
	pending map[int]bool
	done    map[int]result
}

func NewLoader(fetch Fetch) *Loader {
	return &Loader{fetch: fetch, pending: map[int]bool{}, done: map[int]result{}}
}

func (l *Loader) Load(id int) func() (Court, error) {
	if _, ok := l.done[id]; !ok {
		l.pending[id] = true
	}
	return func() (Court, error) {
		if _, ok := l.done[id]; !ok {
			l.dispatch()
		}
		r := l.done[id]
		return r.court, r.err
	}
}

func (l *Loader) dispatch() {
	ids := make([]int, 0, len(l.pending))
	for id := range l.pending {
		ids = append(ids, id)
	}
	clear(l.pending)
	courts, err := l.fetch(ids)
	miss := err
	if miss == nil {
		miss = ErrNotFound
	}
	for _, id := range ids {
		l.done[id] = result{err: miss}
	}
	if err != nil {
		return
	}
	for _, c := range courts {
		l.done[c.ID] = result{court: c}
	}
}
