package exercise

import (
	"slices"
	"testing"
)

func base() []int {
	s := make([]int, 0, 10) // còn chỗ trống, giống slice trong bài học
	return append(s, 18, 19, 20)
}

func TestSlots(t *testing.T) {
	t.Run("With thêm giờ và sắp tăng dần", func(t *testing.T) {
		if got := With(base(), 7); !slices.Equal(got, []int{7, 18, 19, 20}) {
			t.Errorf("With([18 19 20], 7): muốn [7 18 19 20], nhận %v", got)
		}
	})
	t.Run("With không thêm giờ đã có", func(t *testing.T) {
		if got := With(base(), 19); !slices.Equal(got, []int{18, 19, 20}) {
			t.Errorf("With([18 19 20], 19): muốn [18 19 20], nhận %v", got)
		}
	})
	t.Run("hai bản xem thử không đè lên nhau", func(t *testing.T) {
		open := base()
		an := With(open, 21)
		binh := With(open, 22)
		if !slices.Equal(an, []int{18, 19, 20, 21}) || !slices.Equal(binh, []int{18, 19, 20, 22}) {
			t.Errorf("Muốn An [18 19 20 21], Bình [18 19 20 22]. Nhận An %v, Bình %v. Hai slice đang dùng chung một mảng", an, binh)
		}
	})
	t.Run("With không xáo danh sách gốc", func(t *testing.T) {
		open := base()
		With(open, 7)
		if !slices.Equal(open, []int{18, 19, 20}) {
			t.Errorf("Sau With, danh sách gốc muốn giữ [18 19 20], nhận %v. Hãy chép trước khi sắp xếp", open)
		}
	})
	t.Run("Without bỏ đúng giờ", func(t *testing.T) {
		if got := Without(base(), 19); !slices.Equal(got, []int{18, 20}) {
			t.Errorf("Without([18 19 20], 19): muốn [18 20], nhận %v", got)
		}
		if got := Without(base(), 5); !slices.Equal(got, []int{18, 19, 20}) {
			t.Errorf("Without giờ không có: muốn [18 19 20], nhận %v", got)
		}
	})
	t.Run("Without không sửa danh sách gốc", func(t *testing.T) {
		open := base()
		Without(open, 18)
		if !slices.Equal(open, []int{18, 19, 20}) {
			t.Errorf("Sau Without, danh sách gốc muốn giữ [18 19 20], nhận %v. append(s[:i], ...) dồn phần tử ngay trong mảng gốc", open)
		}
	})
	t.Run("kết quả của Without là bản riêng", func(t *testing.T) {
		open := base()
		got := Without(open, 5)
		if len(got) > 0 {
			got[0] = 99
		}
		if open[0] != 18 {
			t.Errorf("Sửa kết quả làm đổi danh sách gốc thành %v. Kể cả khi không xóa gì, hãy trả bản sao", open)
		}
	})
}
