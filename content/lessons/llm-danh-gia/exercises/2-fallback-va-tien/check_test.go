package exercise

import (
	"errors"
	"math"
	"testing"
)

func model(name string, price Price, text string, err error, calls *int) Model {
	return Model{name, price, func(string) (Reply, error) {
		*calls++
		return Reply{text, 1000, 100}, err
	}}
}

func good(s string) bool { return s == "dung" }

func TestServe(t *testing.T) {
	dear, cheap := Price{3, 15}, Price{1, 5}
	t.Run("model chính đạt thì không gọi model sau", func(t *testing.T) {
		a, b := 0, 0
		s := &Server{Chain: []Model{model("chinh", dear, "dung", nil, &a), model("re", cheap, "dung", nil, &b)}}
		out, err := s.Serve("q", good)
		if out != "dung" || err != nil || b != 0 || len(s.Trace) != 1 || !s.Trace[0].OK {
			t.Errorf("Nhận %q, %v, trace %+v", out, err, s.Trace)
		}
	})
	t.Run("lỗi hoặc đầu ra sai thì lui", func(t *testing.T) {
		for _, first := range []struct {
			text string
			err  error
		}{{"dung", errors.New("529")}, {"sai", nil}} {
			a, b := 0, 0
			s := &Server{Chain: []Model{model("chinh", dear, first.text, first.err, &a), model("re", cheap, "dung", nil, &b)}}
			out, err := s.Serve("q", good)
			if out != "dung" || err != nil || len(s.Trace) != 2 || s.Trace[0].OK {
				t.Errorf("Muốn lui sang model rẻ, ghi 2 span, nhận %q, %v, %+v", out, err, s.Trace)
			}
		}
	})
	t.Run("hết chuỗi thì dùng form", func(t *testing.T) {
		a := 0
		s := &Server{Chain: []Model{model("chinh", dear, "sai", nil, &a)}}
		out, err := s.Serve("q", good)
		if !errors.Is(err, ErrUseForm) || out != "" {
			t.Errorf("Muốn ErrUseForm và không trả chữ sai, nhận %q, %v", out, err)
		}
		if _, ok := s.CostPerSuccess(); ok {
			t.Error("Chưa có lần thành công nào thì ok phải là false")
		}
	})
	t.Run("tiền của lần hỏng tính vào việc thành công", func(t *testing.T) {
		a, b := 0, 0
		s := &Server{Chain: []Model{model("chinh", dear, "sai", nil, &a), model("re", cheap, "dung", nil, &b)}}
		_, _ = s.Serve("q", good)
		got, ok := s.CostPerSuccess()
		if !ok || math.Abs(got-0.006) > 1e-9 {
			t.Errorf("Muốn 0,0045 + 0,0015 = 0,006 USD, nhận %v, %v", got, ok)
		}
	})
}
