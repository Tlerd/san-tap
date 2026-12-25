package exercise

import (
	"errors"
	"fmt"
	"slices"
	"testing"
)

// db trả sân theo thứ tự id giảm dần, và không có sân 9.
func db(owner string, calls *[][]int) Fetch {
	return func(ids []int) ([]Court, error) {
		sorted := slices.Clone(ids)
		slices.Sort(sorted)
		*calls = append(*calls, sorted)
		var out []Court
		for _, id := range slices.Backward(sorted) {
			if id != 9 {
				out = append(out, Court{id, fmt.Sprintf("%s-%d", owner, id)})
			}
		}
		return out, nil
	}
}

func name(t *testing.T, get func() (Court, error), want string) {
	t.Helper()
	c, err := get()
	if err != nil || c.Name != want {
		t.Errorf("muốn %s, nhận %q, lỗi %v", want, c.Name, err)
	}
}

func TestLoader(t *testing.T) {
	t.Run("nhiều đơn, một câu truy vấn, id không lặp", func(t *testing.T) {
		var calls [][]int
		l := NewLoader(db("an", &calls))
		a, b, c := l.Load(3), l.Load(7), l.Load(3)
		if len(calls) != 0 {
			t.Fatalf("Load không được truy vấn ngay, đã gọi %v", calls)
		}
		name(t, a, "an-3")
		name(t, b, "an-7")
		name(t, c, "an-3")
		if len(calls) != 1 || !slices.Equal(calls[0], []int{3, 7}) {
			t.Errorf("muốn đúng một lô [3 7], nhận %v", calls)
		}
	})
	t.Run("ghép theo id, thiếu một sân không làm hỏng sân khác", func(t *testing.T) {
		var calls [][]int
		l := NewLoader(db("an", &calls))
		a, missing, b := l.Load(2), l.Load(9), l.Load(5)
		name(t, a, "an-2")
		name(t, b, "an-5")
		if _, err := missing(); !errors.Is(err, ErrNotFound) {
			t.Errorf("sân 9 không có: muốn ErrNotFound, nhận %v", err)
		}
	})
	t.Run("lô sau chỉ hỏi id chưa có", func(t *testing.T) {
		var calls [][]int
		l := NewLoader(db("an", &calls))
		name(t, l.Load(3), "an-3")
		x, y := l.Load(3), l.Load(4)
		name(t, y, "an-4")
		name(t, x, "an-3")
		if len(calls) != 2 || !slices.Equal(calls[1], []int{4}) {
			t.Errorf("muốn lô hai chỉ có [4], nhận %v", calls)
		}
	})
	t.Run("lỗi truy vấn tới mọi id trong lô", func(t *testing.T) {
		boom := errors.New("db down")
		n := 0
		l := NewLoader(func([]int) ([]Court, error) { n++; return nil, boom })
		a, b := l.Load(1), l.Load(2)
		_, ea := a()
		_, eb := b()
		if !errors.Is(ea, boom) || !errors.Is(eb, boom) || n != 1 {
			t.Errorf("muốn cả hai nhận lỗi database sau một lần gọi, nhận %v, %v, %d lần", ea, eb, n)
		}
	})
	t.Run("request của Bình không thấy dữ liệu của An", func(t *testing.T) {
		var ca, cb [][]int
		name(t, NewLoader(db("an", &ca)).Load(1), "an-1")
		name(t, NewLoader(db("binh", &cb)).Load(1), "binh-1")
		l := NewLoader(db("an", &ca))
		l.Load(1)
		name(t, l.Load(2), "an-2")
		if !slices.Equal(ca[len(ca)-1], []int{1, 2}) {
			t.Errorf("loader mới phải tự gom [1 2], nhận %v", ca[len(ca)-1])
		}
	})
}
