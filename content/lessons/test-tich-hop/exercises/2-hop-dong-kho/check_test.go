package exercise

import (
	"errors"
	"fmt"
	"slices"
	"testing"
)

// fake là một repo có thể bị làm sai theo từng kiểu.
type fake struct {
	rows []Booking
	kind string
}

func (f *fake) Add(b Booking) error {
	for _, x := range f.rows {
		if x.Court != b.Court && f.kind != "bỏ qua sân" {
			continue
		}
		hit := b.Start < x.End && x.Start < b.End
		switch f.kind {
		case "chặn cả đơn kề nhau":
			hit = b.Start <= x.End && x.Start <= b.End
		case "chỉ xét giờ bắt đầu":
			hit = b.Start >= x.Start && b.Start < x.End
		case "không kiểm trùng":
			hit = false
		}
		if hit {
			if f.kind == "ghi rồi mới báo lỗi" {
				f.rows = append(f.rows, b)
			}
			if f.kind == "lỗi không phải ErrTaken" {
				return errors.New("duplicate key")
			}
			if f.kind == "đúng, bọc lỗi" {
				return fmt.Errorf("insert: %w", ErrTaken)
			}
			return ErrTaken
		}
	}
	f.rows = append(f.rows, b)
	return nil
}

func (f *fake) List(court int) []Booking {
	if f.kind == "chia sẻ slice" {
		// Sân được hỏi nhiều nhất nằm đầu mảng, và kết quả trỏ thẳng vào mảng đó.
		slices.SortStableFunc(f.rows, func(a, b Booking) int { return a.Court - b.Court })
		n := 0
		for n < len(f.rows) && f.rows[n].Court == court {
			n++
		}
		return f.rows[:n]
	}
	var out []Booking
	for _, x := range f.rows {
		if x.Court == court {
			out = append(out, x)
		}
	}
	if f.kind == "đúng, bọc lỗi" {
		slices.Reverse(out)
	}
	return out
}

func run(t *testing.T, kind string) (got []string) {
	t.Helper()
	defer func() {
		if r := recover(); r != nil {
			t.Fatalf("Contract bị panic trên repo %q: %v. Kiểm độ dài trước khi đọc phần tử", kind, r)
		}
	}()
	return Contract(func() Repo { return &fake{kind: kind} })
}

func TestContract(t *testing.T) {
	for _, good := range []string{"đúng", "đúng, bọc lỗi"} {
		t.Run("chấp nhận repo "+good, func(t *testing.T) {
			if got := run(t, good); len(got) != 0 {
				t.Errorf("Repo này đúng (lỗi có thể được bọc, thứ tự List bất kỳ) nhưng bị báo: %q", got)
			}
		})
	}
	for _, bad := range []string{
		"không kiểm trùng", "chặn cả đơn kề nhau", "chỉ xét giờ bắt đầu", "bỏ qua sân",
		"ghi rồi mới báo lỗi", "lỗi không phải ErrTaken", "chia sẻ slice",
	} {
		t.Run("bắt được repo "+bad, func(t *testing.T) {
			if len(run(t, bad)) == 0 {
				t.Errorf("Hợp đồng của bạn cho qua repo %q. Thêm một trường hợp bắt được nó", bad)
			}
		})
	}
}
