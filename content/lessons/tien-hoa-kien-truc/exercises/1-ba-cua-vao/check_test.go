package exercise

import (
	"errors"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
)

type mem struct {
	rows []Order
	err  error
}

func (m *mem) Add(o Order) error {
	if m.err != nil {
		return m.err
	}
	m.rows = append(m.rows, o)
	return nil
}

func TestChannels(t *testing.T) {
	t.Run("use case tự chặn khi gọi trực tiếp", func(t *testing.T) {
		for _, o := range []Order{{1, 8, 0}, {1, 8, 4}, {1, -1, 1}, {1, 23, 2}} {
			m := &mem{}
			if err := PlaceBooking(m, o); !errors.Is(err, ErrBadHours) || len(m.rows) != 0 {
				t.Errorf("%+v: muốn ErrBadHours và không lưu, nhận %v, %d đơn. Luật phải nằm trong use case.", o, err, len(m.rows))
			}
		}
		m := &mem{}
		if err := PlaceBooking(m, Order{1, 21, 3}); err != nil || len(m.rows) != 1 {
			t.Errorf("21 giờ, 3 tiếng là hợp lệ: %v", err)
		}
	})
	t.Run("HTTP dịch đúng kết quả", func(t *testing.T) {
		for _, c := range []struct {
			body string
			err  error
			want int
		}{
			{`{"court":1,"start":18,"hours":2}`, nil, 201},
			{`{"court":1,"start":18,"hours":5}`, nil, 400},
			{`{oops`, nil, 400},
			{`{"court":1,"start":18,"hours":2}`, errors.New("db hỏng"), 500},
		} {
			rec := httptest.NewRecorder()
			Handler(&mem{err: c.err})(rec, httptest.NewRequest("POST", "/bookings", strings.NewReader(c.body)))
			if rec.Code != c.want {
				t.Errorf("Body %s (lỗi kho: %v): muốn %d, nhận %d", c.body, c.err, c.want, rec.Code)
			}
		}
	})
	t.Run("CSV bỏ dòng sai và báo số dòng", func(t *testing.T) {
		m := &mem{}
		n, skipped, err := ImportCSV(m, strings.NewReader("1,8,2\n1,8,8\n2,x,1\n2,10\n3,20,1\n"))
		if err != nil || n != 2 || !slices.Equal(skipped, []int{2, 3, 4}) || len(m.rows) != 2 {
			t.Errorf("Muốn nhập 2, bỏ dòng [2 3 4], nhận nhập %d, bỏ %v, lưu %d (lỗi: %v)", n, skipped, len(m.rows), err)
		}
	})
	t.Run("CSV dừng khi kho lỗi", func(t *testing.T) {
		boom := errors.New("db hỏng")
		n, _, err := ImportCSV(&mem{err: boom}, strings.NewReader("1,8,2\n1,10,1\n"))
		if !errors.Is(err, boom) || n != 0 {
			t.Errorf("Lỗi kho không phải dòng sai: muốn dừng và trả lỗi, nhận nhập %d, lỗi %v", n, err)
		}
	})
}
