package exercise

import (
	"math"
	"testing"
)

// Một ngày: 800 phút vắng, mỗi phút 600 request, và một phút mở lịch 18.000 request.
func day() Workload {
	m := make([]int, 0, 801)
	for range 400 {
		m = append(m, 600)
	}
	m = append(m, 18000)
	for range 400 {
		m = append(m, 600)
	}
	return Workload{PerMinute: m, MeanMs: 80, PerInstance: 10, TargetUtil: 0.6, Spare: 1,
		RowsPerDay: 3000, BytesPerRow: 600, Overhead: 2, ResponseBytes: 20000}
}

func near(a, b float64) bool { return math.Abs(a-b) <= 1e-6*math.Max(1, math.Abs(b)) }

func TestPlan(t *testing.T) {
	t.Run("đỉnh lấy theo phút đông nhất, không lấy trung bình", func(t *testing.T) {
		if got := Plan(day()).PeakRPS; !near(got, 300) {
			t.Fatalf("Phút đông nhất có 18.000 request nên PeakRPS phải là 300, nhận %v. Trung bình cả ngày che mất đỉnh", got)
		}
	})
	t.Run("số request đang dở theo Little's Law", func(t *testing.T) {
		if got := Plan(day()).InFlight; !near(got, 24) {
			t.Fatalf("300 req/s x 0,08 giây = 24 request đang dở, nhận %v. Nhớ đổi mili giây sang giây", got)
		}
	})
	t.Run("số instance làm tròn lên rồi cộng dự phòng", func(t *testing.T) {
		if got := Plan(day()).Instances; got != 5 {
			t.Fatalf("24 / (10 x 0,6) = 4, cộng 1 dự phòng: muốn 5, nhận %d", got)
		}
		w := day()
		w.MeanMs = 90 // 27 request đang dở, 27/6 = 4,5
		if got := Plan(w).Instances; got != 6 {
			t.Fatalf("27 / 6 = 4,5 phải làm tròn LÊN thành 5, cộng 1 dự phòng: muốn 6, nhận %d", got)
		}
	})
	t.Run("tải rất nhỏ vẫn cần một bản và bản dự phòng", func(t *testing.T) {
		w := day()
		w.PerMinute = []int{0}
		if got := Plan(w).Instances; got != 2 {
			t.Fatalf("Không có request vẫn cần 1 bản chạy cộng 1 dự phòng: muốn 2, nhận %d", got)
		}
	})
	t.Run("dung lượng một năm gồm hệ số index", func(t *testing.T) {
		if got := Plan(day()).StorageYear; !near(got, 1_314_000_000) {
			t.Fatalf("3000 x 600 x 2 x 365 = 1.314.000.000 byte, nhận %.0f. Đừng quên hệ số index", got)
		}
	})
	t.Run("băng thông đỉnh và tổng tháng là hai số khác nhau", func(t *testing.T) {
		got := Plan(day())
		if !near(got.PeakBytesPerSec, 6_000_000) {
			t.Fatalf("Lúc đỉnh: 300 x 20.000 = 6.000.000 byte/s, nhận %.0f", got.PeakBytesPerSec)
		}
		// (800 x 600 + 18000) = 498.000 request mỗi ngày
		if !near(got.EgressMonth, 498_000*20_000*30) {
			t.Fatalf("Tổng tháng = tổng request cả ngày x byte x 30 = %.0f, nhận %.0f. Đừng nhân đỉnh cho cả tháng", float64(498_000*20_000*30), got.EgressMonth)
		}
	})
}
