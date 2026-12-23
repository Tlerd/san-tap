package exercise

import (
	"errors"
	"testing"
)

type fakeStore struct{ rows []Booking }

func (s *fakeStore) HasOverlap(court, start, end int) bool {
	for _, b := range s.rows {
		if b.Court == court && b.Start < end && start < b.End {
			return true
		}
	}
	return false
}

func (s *fakeStore) Insert(b Booking) Booking {
	b.ID = len(s.rows) + 1
	s.rows = append(s.rows, b)
	return b
}

func TestModel(t *testing.T) {
	t.Run("booking hợp lệ được lưu và có ID", func(t *testing.T) {
		s := &fakeStore{}
		b, err := Model{Store: s}.Book(3, 8, 2)
		want := Booking{ID: 1, Court: 3, Start: 8, End: 10, Price: 240000}
		if err != nil || b != want || len(s.rows) != 1 {
			t.Fatalf("Đặt sân 3, 8 giờ, 2 tiếng: muốn %+v, nhận %+v, lỗi %v", want, b, err)
		}
	})

	t.Run("giá tính từng giờ quanh mốc 17 giờ", func(t *testing.T) {
		for _, c := range []struct{ start, hours, want int }{{16, 2, 320000}, {17, 1, 200000}, {15, 3, 440000}, {16, 1, 120000}} {
			b, err := Model{Store: &fakeStore{}}.Book(1, c.start, c.hours)
			if err != nil || b.Price != c.want {
				t.Errorf("Bắt đầu %d giờ, %d tiếng: muốn %d đồng, nhận %d, lỗi %v", c.start, c.hours, c.want, b.Price, err)
			}
		}
	})

	t.Run("dữ liệu sai trả ErrInvalid và không lưu", func(t *testing.T) {
		for _, c := range [][3]int{{0, 8, 1}, {1, 5, 1}, {1, 21, 2}, {1, 8, 0}, {1, 8, 4}} {
			s := &fakeStore{}
			_, err := Model{Store: s}.Book(c[0], c[1], c[2])
			if !errors.Is(err, ErrInvalid) || len(s.rows) != 0 {
				t.Errorf("Sân %d, %d giờ, %d tiếng: muốn ErrInvalid và không lưu, nhận lỗi %v, %d dòng", c[0], c[1], c[2], err, len(s.rows))
			}
		}
	})

	t.Run("đúng mốc mở và đóng cửa thì được", func(t *testing.T) {
		for _, c := range [][2]int{{6, 1}, {19, 3}} {
			if _, err := (Model{Store: &fakeStore{}}).Book(1, c[0], c[1]); err != nil {
				t.Errorf("%d giờ, %d tiếng phải được, nhận %v", c[0], c[1], err)
			}
		}
	})

	t.Run("trùng giờ trả ErrTaken, giờ liền kề thì được", func(t *testing.T) {
		s := &fakeStore{}
		m := Model{Store: s}
		m.Book(3, 18, 2)
		if _, err := m.Book(3, 19, 1); !errors.Is(err, ErrTaken) || len(s.rows) != 1 {
			t.Errorf("Đặt 19 giờ khi đã có 18-20: muốn ErrTaken, nhận %v, %d dòng", err, len(s.rows))
		}
		if _, err := m.Book(3, 20, 1); err != nil {
			t.Errorf("Đặt 20 giờ ngay sau 18-20 phải được, nhận %v", err)
		}
		if _, err := m.Book(4, 18, 1); err != nil {
			t.Errorf("Sân 4 cùng giờ phải được, nhận %v", err)
		}
	})
}
