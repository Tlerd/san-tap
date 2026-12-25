package exercise

import "errors"

var ErrTaken = errors.New("giờ đã có người đặt")

type Booking struct{ Court, Start, End int }

type Repo interface {
	Add(b Booking) error
	List(court int) []Booking
}

// Contract trả về mô tả các lời hứa mà repo vi phạm.
func Contract(newRepo func() Repo) []string {
	var bad []string
	r := newRepo()
	if err := r.Add(Booking{1, 18, 19}); err != nil {
		bad = append(bad, "không thêm được đơn đầu tiên")
	}
	return bad
}
