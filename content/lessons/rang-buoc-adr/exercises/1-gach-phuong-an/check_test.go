package exercise

import (
	"slices"
	"testing"
)

var cons = []Constraint{
	{Source: "chủ sản phẩm", MaxCost: 500},
	{Source: "đội trực", NoNewOnCall: true},
	{Source: "lịch mùa giải", MaxWeeks: 2},
}

func TestScreen(t *testing.T) {
	t.Run("phương án đạt mọi ràng buộc được giữ", func(t *testing.T) {
		got := Screen(cons, []Option{{Name: "bảng tổng hợp", Weeks: 1}, {Name: "replica", Cost: 500, Weeks: 2}})
		if len(got) != 2 || got[0].Name != "bảng tổng hợp" || !got[0].Kept || !got[1].Kept {
			t.Errorf("Cả hai đều đạt, bằng đúng mức vẫn đạt. Nhận %+v. Dòng có MaxCost = 0 không giới hạn tiền", got)
		}
	})

	t.Run("ghi đủ mọi vi phạm theo thứ tự ràng buộc", func(t *testing.T) {
		got := Screen(cons, []Option{{Name: "kafka", Cost: 4000, Weeks: 8, NewOnCall: true}})
		want := []string{"chủ sản phẩm", "đội trực", "lịch mùa giải"}
		if got[0].Kept || !slices.Equal(got[0].Violations, want) {
			t.Errorf("Muốn bị loại với %v, nhận %+v. Đừng dừng ở vi phạm đầu: ràng buộc có thể được nới từng cái", want, got[0])
		}
	})

	t.Run("rẻ và nhanh vẫn bị loại nếu thêm việc trực", func(t *testing.T) {
		got := Screen(cons, []Option{{Name: "tự dựng Redis", Cost: 100, Weeks: 1, NewOnCall: true}})
		if got[0].Kept || !slices.Equal(got[0].Violations, []string{"đội trực"}) {
			t.Errorf("Muốn chỉ vi phạm của đội trực, nhận %+v", got[0])
		}
	})

	t.Run("một nguồn đặt hai giới hạn chỉ ghi một lần", func(t *testing.T) {
		two := []Constraint{{Source: "sếp", MaxCost: 500}, {Source: "sếp", MaxWeeks: 2}}
		got := Screen(two, []Option{{Name: "x", Cost: 900, Weeks: 9}})
		if !slices.Equal(got[0].Violations, []string{"sếp"}) {
			t.Errorf("Muốn [sếp], nhận %v", got[0].Violations)
		}
	})
}
