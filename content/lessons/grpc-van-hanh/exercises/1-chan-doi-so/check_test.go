package exercise

import (
	"slices"
	"testing"
)

func quote() Message {
	return Message{Fields: []Field{
		{1, "court_fee", "int64"}, {2, "debug_rule", "int64"}, {3, "discount", "int64"}, {4, "total", "int64"},
	}}
}

func check(t *testing.T, old, new Message, want ...Violation) {
	t.Helper()
	got := Breaking(old, new)
	if !slices.Equal(got, want) {
		t.Errorf("muốn %v, nhận %v", want, got)
	}
}

func TestBreaking(t *testing.T) {
	t.Run("dồn số sau khi xóa field, mọi tên vẫn còn, vẫn phải chặn", func(t *testing.T) {
		n := Message{Fields: []Field{{1, "court_fee", "int64"}, {2, "discount", "int64"}, {3, "total", "int64"}}}
		check(t, quote(), n, Violation{2, "NAME_CHANGED"}, Violation{3, "RENUMBERED"}, Violation{4, "RENUMBERED"})
	})
	t.Run("xóa có reserved cả số và tên, thêm field số mới thì qua", func(t *testing.T) {
		n := Message{
			Fields:          []Field{{1, "court_fee", "int64"}, {3, "discount", "int64"}, {4, "total", "int64"}, {5, "note", "string"}},
			ReservedNumbers: []int{2}, ReservedNames: []string{"debug_rule"},
		}
		check(t, quote(), n)
	})
	t.Run("xóa mà không reserved gì", func(t *testing.T) {
		n := Message{Fields: []Field{{1, "court_fee", "int64"}, {3, "discount", "int64"}, {4, "total", "int64"}}}
		check(t, quote(), n, Violation{2, "NAME_NOT_RESERVED"}, Violation{2, "NUMBER_NOT_RESERVED"})
	})
	t.Run("mới reserved số, quên tên", func(t *testing.T) {
		n := Message{Fields: []Field{{1, "court_fee", "int64"}, {3, "discount", "int64"}, {4, "total", "int64"}}, ReservedNumbers: []int{2}}
		check(t, quote(), n, Violation{2, "NAME_NOT_RESERVED"})
	})
	t.Run("đổi kiểu, giữ nguyên tên và số", func(t *testing.T) {
		n := quote()
		n.Fields[3].Type = "string"
		check(t, quote(), n, Violation{4, "TYPE_CHANGED"})
	})
	t.Run("lấy lại số đã reserved để cấp cho field mới", func(t *testing.T) {
		old := Message{Fields: []Field{{1, "court_fee", "int64"}}, ReservedNumbers: []int{2}}
		n := Message{Fields: []Field{{1, "court_fee", "int64"}, {2, "tip", "int64"}}}
		check(t, old, n, Violation{2, "RESERVATION_REMOVED"})
	})
}
