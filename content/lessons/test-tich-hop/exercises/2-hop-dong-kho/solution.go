package exercise

import (
	"errors"
	"slices"
)

var ErrTaken = errors.New("giờ đã có người đặt")

type Booking struct{ Court, Start, End int }

type Repo interface {
	Add(b Booking) error
	List(court int) []Booking
}

// Contract trả về mô tả các lời hứa mà repo vi phạm.
func Contract(newRepo func() Repo) []string {
	var bad []string
	base := Booking{1, 18, 20}

	for _, b := range []Booking{{1, 17, 19}, {1, 19, 21}, {1, 18, 19}, {1, 17, 21}, {1, 18, 20}} {
		r := newRepo()
		if err := r.Add(base); err != nil {
			return append(bad, "không thêm được đơn đầu tiên")
		}
		if err := r.Add(b); !errors.Is(err, ErrTaken) {
			bad = append(bad, "đơn giao nhau không bị từ chối bằng ErrTaken")
		}
		if got := r.List(1); !slices.Equal(got, []Booking{base}) {
			bad = append(bad, "đơn bị từ chối vẫn để lại dấu vết")
		}
	}

	r := newRepo()
	all := []Booking{{1, 18, 19}, {1, 19, 20}, {1, 17, 18}}
	for _, b := range append(slices.Clone(all), Booking{2, 18, 19}) {
		if err := r.Add(b); err != nil {
			bad = append(bad, "đơn kề nhau hoặc khác sân bị từ chối")
		}
	}
	got := r.List(1)
	sorted := slices.Clone(got)
	slices.SortFunc(sorted, func(a, b Booking) int { return a.Start - b.Start })
	if !slices.Equal(sorted, []Booking{{1, 17, 18}, {1, 18, 19}, {1, 19, 20}}) {
		return append(bad, "List không trả đúng các đơn của sân")
	}
	before := slices.Clone(got)
	got[0].Start = 99
	if !slices.Equal(r.List(1), before) {
		bad = append(bad, "sửa kết quả List làm đổi dữ liệu trong repo")
	}
	return bad
}
