package exercise

import (
	"slices"
	"testing"
)

var gates = map[string]float64{"p99": 300, "report": 3}
var priority = []string{"cost", "parts"}

func c(name string, p99, report, cost, parts float64) Candidate {
	return Candidate{name, map[string]float64{"p99": p99, "report": report, "cost": cost, "parts": parts}}
}

func TestDecide(t *testing.T) {
	t.Run("trượt một ngưỡng là loại dù mọi thứ khác đẹp", func(t *testing.T) {
		got := Choose(gates, priority, []Candidate{c("replica", 100, 9, 0, 0), c("summary", 290, 1, 400, 1)})
		if got != "summary" {
			t.Errorf("replica mở báo cáo 9 giây, quá ngưỡng 3. Muốn summary, nhận %q", got)
		}
	})

	t.Run("qua cổng rồi thì theo ưu tiên, không cộng điểm", func(t *testing.T) {
		got := Choose(gates, priority, []Candidate{c("nhanh", 50, 0.1, 400, 1), c("rẻ", 300, 3, 0, 5)})
		if got != "rẻ" {
			t.Errorf("Chi phí đứng đầu ưu tiên, nhanh hơn ngưỡng không được thưởng. Muốn rẻ, nhận %q", got)
		}
		got = Choose(gates, priority, []Candidate{c("ba phần", 50, 1, 0, 3), c("một phần", 200, 2, 0, 1)})
		if got != "một phần" {
			t.Errorf("Bằng tiền thì xét parts. Nhận %q", got)
		}
	})

	t.Run("thiếu số đo không được tính là 0", func(t *testing.T) {
		nodata := Candidate{"chưa đo", map[string]float64{"p99": 100, "cost": 0, "parts": 0}}
		if got := Choose(gates, priority, []Candidate{nodata}); got != "" {
			t.Errorf("Chưa đo report thì chưa qua cổng, muốn chuỗi rỗng, nhận %q", got)
		}
	})

	tr := []Trigger{{"p99", 300, 3}}
	day := func(v float64) map[string]float64 { return map[string]float64{"p99": v} }

	t.Run("một ngày nhọn không đủ để mở lại", func(t *testing.T) {
		fired, _ := Revisit(tr, []map[string]float64{day(100), day(900), day(120)})
		if len(fired) != 0 {
			t.Errorf("Cần 3 ngày liền trên ngưỡng, nhận fired %v", fired)
		}
		if fired, _ = Revisit(tr, []map[string]float64{day(400), day(500)}); len(fired) != 0 {
			t.Errorf("Mới có 2 ngày, nhận fired %v", fired)
		}
	})

	t.Run("đủ số ngày cuối liền nhau thì nổ", func(t *testing.T) {
		fired, missing := Revisit(tr, []map[string]float64{day(100), day(301), day(400), day(350)})
		if !slices.Equal(fired, []string{"p99"}) || len(missing) != 0 {
			t.Errorf("Muốn fired [p99], nhận %v và missing %v", fired, missing)
		}
	})

	t.Run("mất số đo phải được báo ra", func(t *testing.T) {
		fired, missing := Revisit(tr, []map[string]float64{day(400), {}, day(400)})
		if len(fired) != 0 || !slices.Equal(missing, []string{"p99"}) {
			t.Errorf("Ngày giữa không có số đo: muốn không nổ và missing [p99], nhận %v và %v. Giám sát hỏng thì điều kiện đảo ngược thành vô dụng", fired, missing)
		}
	})
}
