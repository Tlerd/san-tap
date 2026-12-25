package exercise

import "errors"

var ErrNotFound = errors.New("không tìm thấy sân")

type Court struct {
	ID   int
	Name string
}

type Fetch func(ids []int) ([]Court, error)

type Loader struct{ fetch Fetch }

func NewLoader(fetch Fetch) *Loader { return &Loader{fetch: fetch} }

// Load bản đầu: mỗi id một câu truy vấn. Đây là N+1.
func (l *Loader) Load(id int) func() (Court, error) {
	return func() (Court, error) {
		courts, err := l.fetch([]int{id})
		if err != nil {
			return Court{}, err
		}
		if len(courts) == 0 {
			return Court{}, ErrNotFound
		}
		return courts[0], nil
	}
}
