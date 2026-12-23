package exercise

import (
	"database/sql"
	"errors"
	"fmt"
	"testing"
)

var errDown = errors.New("hết kết nối database")

func repoWith(err error) Repo {
	return Repo{Query: func(id int) (Booking, error) {
		if err != nil {
			return Booking{}, err
		}
		return Booking{ID: id, Court: "Sân 3"}, nil
	}}
}

type stubRepo struct{ err error }

func (s stubRepo) Get(int) (Booking, error) { return Booking{}, s.err }

func TestRepo(t *testing.T) {
	t.Run("đọc được thì trả booking", func(t *testing.T) {
		b, err := repoWith(nil).Get(7)
		if err != nil || b.ID != 7 || b.Court != "Sân 3" {
			t.Errorf("Muốn booking 7 ở Sân 3, nhận %+v (lỗi: %v)", b, err)
		}
	})

	t.Run("không có dòng là ErrNotFound", func(t *testing.T) {
		for _, src := range []error{sql.ErrNoRows, fmt.Errorf("query: %w", sql.ErrNoRows)} {
			if _, err := repoWith(src).Get(7); !errors.Is(err, ErrNotFound) {
				t.Errorf("Query trả %q: muốn ErrNotFound, nhận %v", src, err)
			}
		}
	})

	t.Run("database lỗi không phải là không tìm thấy", func(t *testing.T) {
		_, err := repoWith(errDown).Get(7)
		if errors.Is(err, ErrNotFound) || !errors.Is(err, errDown) {
			t.Errorf("Database lỗi: muốn giữ nguyên nhân gốc và không phải ErrNotFound, nhận %v", err)
		}
	})

	t.Run("status theo đúng ý nghĩa", func(t *testing.T) {
		cases := []struct {
			err  error
			want int
		}{{nil, 200}, {ErrNotFound, 404}, {fmt.Errorf("x: %w", ErrNotFound), 404}, {errDown, 503}}
		for _, c := range cases {
			if got := StatusFor(stubRepo{c.err}, 7); got != c.want {
				t.Errorf("Lỗi %v: muốn status %d, nhận %d", c.err, c.want, got)
			}
		}
	})
}
