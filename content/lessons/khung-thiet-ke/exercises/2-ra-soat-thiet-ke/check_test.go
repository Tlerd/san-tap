package exercise

import (
	"slices"
	"testing"
)

var design = Design{
	Reqs: []Requirement{{"R1", "p99 < 500ms"}, {"R2", ""}, {"R3", "tuổi cache"}},
	Parts: []Part{
		{Name: "app", Serves: []string{"R1", "R2"}, Peak: 400, Cap: 1000, Instances: 4, Critical: true},
		{Name: "db", Serves: []string{"R1"}, Peak: 400, Cap: 160, Instances: 1, Critical: true},
		{Name: "sms", Peak: 8, Instances: 1},
		{Name: "lb", Peak: 408, Cap: 500, Instances: 1, Critical: true, OnFail: "lb dự phòng của nhà cung cấp"},
		{Name: "map", Peak: 50, Instances: 2},
	},
}

func TestReview(t *testing.T) {
	t.Run("yêu cầu không đo được hoặc không ai nhận là lỗ hổng", func(t *testing.T) {
		got := Review(design)
		if len(got) < 2 || got[0] != "uncovered:R2" || got[1] != "uncovered:R3" {
			t.Errorf("Muốn bắt đầu bằng uncovered:R2 (thiếu Metric) và uncovered:R3 (không khối nào), nhận %v", got)
		}
	})

	t.Run("chưa đo và điểm hỏng đơn được nêu tên", func(t *testing.T) {
		got := Review(design)
		want := []string{"uncovered:R2", "uncovered:R3", "spof:db", "unmeasured:sms", "unmeasured:map"}
		if !slices.Equal(got, want) {
			t.Errorf("Muốn %v, nhận %v. lb có OnFail, sms không Critical", want, got)
		}
	})

	t.Run("khối chưa đo đứng trước, rồi tỷ lệ cao nhất", func(t *testing.T) {
		got := DeepDive(design, 0.7, 10)
		want := []string{"sms", "map", "db", "lb"}
		if !slices.Equal(got, want) {
			t.Errorf("Muốn %v (db 2,5 lần, lb 0,82), nhận %v. Chưa đo không phải là an toàn", want, got)
		}
	})

	t.Run("thời gian có hạn thì chỉ lấy n chỗ", func(t *testing.T) {
		if got := DeepDive(design, 0.7, 1); !slices.Equal(got, []string{"sms"}) {
			t.Errorf("Muốn [sms], nhận %v", got)
		}
		if got := DeepDive(Design{Parts: []Part{{Name: "app", Peak: 70, Cap: 100}}}, 0.7, 3); len(got) != 0 {
			t.Errorf("Đúng bằng mức mục tiêu thì chưa cần đào, nhận %v", got)
		}
	})
}
