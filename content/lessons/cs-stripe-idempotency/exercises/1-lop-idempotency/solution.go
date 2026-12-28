package exercise

import (
	"sync"
	"time"
)

type Response struct {
	Status int
	Body   string
}

type record struct {
	params  string
	done    bool
	resp    Response
	created time.Time
}

type Layer struct {
	now  func() time.Time
	mu   sync.Mutex
	keys map[[2]string]*record
}

func NewLayer(now func() time.Time) *Layer {
	return &Layer{now: now, keys: map[[2]string]*record{}}
}

// reserve giữ chỗ key. rec khác nil nghĩa là người gọi phải chạy exec.
func (l *Layer) reserve(id [2]string, params string, validate func() error) (*record, Response) {
	l.mu.Lock()
	defer l.mu.Unlock()
	old, ok := l.keys[id]
	if ok && old.done && l.now().Sub(old.created) >= 24*time.Hour {
		ok = false
	}
	switch {
	case ok && old.params != params:
		return nil, Response{422, "key dùng lại với tham số khác"}
	case ok && !old.done:
		return nil, Response{409, "đang xử lý"}
	case ok:
		return nil, old.resp
	}
	if err := validate(); err != nil {
		return nil, Response{400, err.Error()}
	}
	rec := &record{params: params, created: l.now()}
	l.keys[id] = rec
	return rec, Response{}
}

func (l *Layer) Do(account, key, params string, validate func() error, exec func() Response) Response {
	if key == "" {
		if err := validate(); err != nil {
			return Response{400, err.Error()}
		}
		return exec()
	}
	if len(key) > 255 {
		return Response{400, "key quá dài"}
	}
	rec, resp := l.reserve([2]string{account, key}, params, validate)
	if rec == nil {
		return resp
	}
	resp = exec()
	l.mu.Lock()
	defer l.mu.Unlock()
	rec.done, rec.resp = true, resp
	return resp
}
