package exercise

import (
	"errors"
	"fmt"
	"slices"
	"testing"
)

// indexes đi khắp cây lỗi và lấy Index của mọi SlotError.
func indexes(err error) []int {
	if e, ok := err.(*SlotError); ok {
		if e == nil {
			return nil
		}
		return []int{e.Index}
	}
	var out []int
	switch u := err.(type) {
	case interface{ Unwrap() []error }:
		for _, c := range u.Unwrap() {
			out = append(out, indexes(c)...)
		}
	case interface{ Unwrap() error }:
		out = indexes(u.Unwrap())
	}
	return out
}

func TestValidate(t *testing.T) {
	good := Request{1, 18, 19}
	closed := Request{2, 21, 23}
	backwards := Request{3, 10, 10}

	t.Run("mọi khung hợp lệ thì trả nil thật", func(t *testing.T) {
		if err := Validate([]Request{good, good}); err != nil {
			t.Errorf("Muốn nil, nhận một error khác nil (kiểu %T). Con trỏ nil gói trong interface vẫn khác nil", err)
		}
	})

	t.Run("danh sách rỗng trả nil", func(t *testing.T) {
		if err := Validate(nil); err != nil {
			t.Errorf("Không có khung nào thì không có lỗi, nhận kiểu %T", err)
		}
	})

	t.Run("báo đủ mọi khung sai theo thứ tự", func(t *testing.T) {
		err := Validate([]Request{closed, good, backwards})
		if err == nil {
			t.Fatal("Hai khung sai mà nhận nil")
		}
		if got := indexes(err); !slices.Equal(got, []int{0, 2}) {
			t.Errorf("Muốn lỗi ở khung [0 2], nhận %v. Hãy gom mọi lỗi bằng errors.Join, không chỉ giữ lỗi cuối", got)
		}
	})

	t.Run("errors.Is nhận ra cả hai nguyên nhân", func(t *testing.T) {
		err := Validate([]Request{closed, backwards})
		if err == nil {
			t.Fatal("Muốn có lỗi, nhận nil")
		}
		if !errors.Is(err, ErrClosed) || !errors.Is(err, ErrRange) {
			t.Error("Muốn errors.Is đúng với cả ErrClosed và ErrRange. SlotError cần method Unwrap")
		}
	})

	t.Run("lấy được SlotError kể cả sau khi bọc thêm", func(t *testing.T) {
		err := Validate([]Request{good, closed})
		if err == nil {
			t.Fatal("Muốn có lỗi, nhận nil")
		}
		e, ok := errors.AsType[*SlotError](fmt.Errorf("đặt lịch: %w", err))
		if !ok || e == nil || e.Court != 2 || e.Index != 1 {
			t.Errorf("Muốn SlotError của sân 2 ở khung 1, nhận %v", e)
		}
	})
}
