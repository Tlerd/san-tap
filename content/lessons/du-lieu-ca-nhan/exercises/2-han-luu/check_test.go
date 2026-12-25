package exercise

import (
	"slices"
	"testing"
	"time"
)

const day = 24 * time.Hour

var (
	now  = time.Date(2026, 12, 25, 0, 0, 0, 0, time.UTC)
	keep = map[string]time.Duration{"marketing": 30 * day, "booking": 365 * day}
)

func ago(days int) time.Time { return now.Add(-time.Duration(days) * day) }

func check(t *testing.T, records []Record, erased map[int]bool, want []int, why string) {
	t.Helper()
	got, err := Due(records, keep, erased, now)
	if err != nil || !slices.Equal(got, want) {
		t.Errorf("%s: muốn %v, nhận %v (%v)", why, want, got, err)
	}
}

func TestDue(t *testing.T) {
	t.Run("đúng hạn theo từng mục đích", func(t *testing.T) {
		check(t, []Record{
			{ID: 3, CustomerID: 1, Purpose: "marketing", EndedAt: ago(40)},
			{ID: 2, CustomerID: 1, Purpose: "booking", EndedAt: ago(40)},
			{ID: 1, CustomerID: 2, Purpose: "marketing", EndedAt: ago(30)},
			{ID: 4, CustomerID: 2, Purpose: "marketing", EndedAt: ago(29)},
		}, nil, []int{1, 3}, "Đủ 30 ngày là đến hạn, kết quả tăng dần")
	})
	t.Run("mục đích còn hiệu lực thì giữ", func(t *testing.T) {
		check(t, []Record{{ID: 1, CustomerID: 1, Purpose: "booking"}}, nil, nil, "EndedAt bằng không chưa phải là quá hạn")
	})
	t.Run("khách đã yêu cầu xóa bị xóa lại sau khi khôi phục", func(t *testing.T) {
		check(t, []Record{
			{ID: 1, CustomerID: 7, Purpose: "booking"},
			{ID: 2, CustomerID: 7, Purpose: "marketing", EndedAt: ago(1)},
			{ID: 3, CustomerID: 8, Purpose: "booking"},
		}, map[int]bool{7: true}, []int{1, 2}, "Mọi bản ghi của khách 7")
	})
	t.Run("bản ghi bị giữ không bao giờ xóa", func(t *testing.T) {
		check(t, []Record{
			{ID: 1, CustomerID: 7, Purpose: "booking", EndedAt: ago(999), Hold: true},
		}, map[int]bool{7: true}, nil, "Hold thắng cả hạn lưu và yêu cầu xóa")
	})
	t.Run("thiếu quy tắc thì báo lỗi", func(t *testing.T) {
		got, err := Due([]Record{
			{ID: 1, CustomerID: 1, Purpose: "marketing", EndedAt: ago(90)},
			{ID: 2, CustomerID: 1, Purpose: "analytics", EndedAt: ago(1)},
		}, keep, nil, now)
		if err == nil || len(got) != 0 {
			t.Errorf("Mục đích analytics chưa có thời hạn: muốn lỗi và không có danh sách, nhận %v (%v)", got, err)
		}
	})
}
