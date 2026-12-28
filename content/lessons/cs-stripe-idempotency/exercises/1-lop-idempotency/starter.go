package exercise

import "time"

type Response struct {
	Status int
	Body   string
}

type Layer struct {
	now func() time.Time
}

func NewLayer(now func() time.Time) *Layer {
	return &Layer{now: now}
}

// Do hiện chạy lại mọi thứ ở mỗi lần gửi.
func (l *Layer) Do(account, key, params string, validate func() error, exec func() Response) Response {
	if err := validate(); err != nil {
		return Response{400, err.Error()}
	}
	return exec()
}
