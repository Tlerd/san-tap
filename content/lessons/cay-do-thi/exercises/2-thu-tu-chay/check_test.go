package exercise

import (
	"slices"
	"testing"
)

func check(t *testing.T, needs map[string][]string, want []string, hint string) {
	t.Helper()
	for range 20 {
		got, err := Order(needs)
		if err != nil || !slices.Equal(got, want) {
			t.Fatalf("muốn %v, nhận %v, lỗi %v. %s", want, got, err, hint)
		}
	}
}

func TestOrder(t *testing.T) {
	t.Run("chuỗi phụ thuộc và bước không là khóa", func(t *testing.T) {
		check(t, map[string][]string{"c": {"b"}, "b": {"a"}}, []string{"a", "b", "c"}, "a chỉ đứng trong danh sách cần nhưng vẫn là một bước")
	})
	t.Run("nhiều bước sẵn sàng thì theo bảng chữ cái", func(t *testing.T) {
		check(t, map[string][]string{"booking": {"user", "court"}, "review": {"booking"}, "court": {"venue"}},
			[]string{"user", "venue", "court", "booking", "review"}, "lúc đầu user và venue cùng sẵn sàng, user đứng trước")
	})
	t.Run("bước mới sẵn sàng có thể chen trước bước đang chờ", func(t *testing.T) {
		check(t, map[string][]string{"b": {"m"}, "z": nil}, []string{"m", "b", "z"}, "xong m thì b nhỏ hơn z, nên b đi trước")
	})
	t.Run("tên cần bị lặp", func(t *testing.T) {
		check(t, map[string][]string{"b": {"a", "a"}}, []string{"a", "b"}, "mỗi bước đúng một lần")
	})
	t.Run("vòng thì báo lỗi", func(t *testing.T) {
		for _, needs := range []map[string][]string{
			{"a": {"b"}, "b": {"c"}, "c": {"a"}},
			{"a": {"a"}},
			{"ok": nil, "x": {"y"}, "y": {"x"}},
		} {
			if got, err := Order(needs); err == nil {
				t.Errorf("Order(%v): muốn lỗi, nhận %v", needs, got)
			}
		}
	})
}
