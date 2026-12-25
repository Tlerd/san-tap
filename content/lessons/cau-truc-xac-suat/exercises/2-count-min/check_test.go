package exercise

import (
	"fmt"
	"testing"
)

// 2000 khóa nhỏ mỗi khóa 5 lần, thêm một khóa nặng 3000 lần: tổng 13000.
func traffic(s *Sketch) {
	s.Add("ip-nang", 3000)
	for i := range 2000 {
		s.Add(fmt.Sprintf("ip-%d", i), 5)
	}
}

func TestSketch(t *testing.T) {
	t.Run("không bao giờ đếm thiếu", func(t *testing.T) {
		s := New(512, 4)
		traffic(s)
		if got := s.Count("ip-nang"); got < 3000 {
			t.Errorf("Khóa nặng: muốn ít nhất 3000, nhận %d", got)
		}
		for i := range 2000 {
			if got := s.Count(fmt.Sprintf("ip-%d", i)); got < 5 {
				t.Fatalf("ip-%d: muốn ít nhất 5, nhận %d", i, got)
			}
		}
	})

	t.Run("lấy min nhiều hàng nên phần thổi phồng nhỏ", func(t *testing.T) {
		s := New(512, 4)
		traffic(s)
		bad := 0
		for i := range 2000 {
			if s.Count(fmt.Sprintf("ip-%d", i)) > 100 {
				bad++
			}
		}
		if bad > 5 {
			t.Errorf("Có %d khóa nhỏ bị đếm trên 100: các hàng phải băm khác nhau và Count lấy min", bad)
		}
	})

	t.Run("khóa chưa thấy trong bảng trống bằng 0", func(t *testing.T) {
		s := New(64, 3)
		if got := s.Count("x"); got != 0 {
			t.Errorf("Muốn 0, nhận %d", got)
		}
		s.Add("x", 7)
		if got := s.Count("x"); got != 7 {
			t.Errorf("Muốn 7, nhận %d", got)
		}
	})

	t.Run("gộp hai máy chủ thành một số", func(t *testing.T) {
		a, b := New(256, 4), New(256, 4)
		a.Add("tu-khoa", 40)
		b.Add("tu-khoa", 2)
		if err := a.Merge(b); err != nil {
			t.Fatalf("Cùng kích thước phải gộp được: %v", err)
		}
		if got := a.Count("tu-khoa"); got != 42 {
			t.Errorf("Muốn 42, nhận %d", got)
		}
		if a.Merge(New(128, 4)) == nil || a.Merge(New(256, 2)) == nil {
			t.Error("Khác w hoặc d phải trả lỗi")
		}
		if got := a.Count("tu-khoa"); got != 42 {
			t.Errorf("Gộp lỗi không được làm đổi dữ liệu, nhận %d", got)
		}
	})
}
