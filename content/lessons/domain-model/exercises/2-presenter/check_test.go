package exercise

import (
	"testing"
	"time"
)

func TestPresent(t *testing.T) {
	at := time.Date(2026, 12, 24, 12, 30, 0, 0, time.UTC)

	t.Run("giờ Việt Nam", func(t *testing.T) {
		if got := Present(Detail{Start: at}).When; got != "19:30 24/12/2026" {
			t.Errorf("12:30 UTC: muốn \"19:30 24/12/2026\", nhận %q", got)
		}
	})
	t.Run("giờ Việt Nam sang ngày mới", func(t *testing.T) {
		late := time.Date(2026, 12, 31, 18, 0, 0, 0, time.UTC)
		if got := Present(Detail{Start: late}).When; got != "01:00 01/01/2027" {
			t.Errorf("Muốn \"01:00 01/01/2027\", nhận %q", got)
		}
	})
	t.Run("tiền", func(t *testing.T) {
		for n, want := range map[int64]string{0: "Miễn phí", 500: "500đ", 80_000: "80.000đ", 100_000: "100.000đ", 1_200_000: "1.200.000đ"} {
			if got := Present(Detail{Start: at, Price: n}).Price; got != want {
				t.Errorf("Giá %d: muốn %q, nhận %q", n, want, got)
			}
		}
	})
	t.Run("nhãn trạng thái", func(t *testing.T) {
		for code, want := range map[string]string{"PENDING": "Chờ xác nhận", "CONFIRMED": "Đã xác nhận", "CANCELLED": "Đã hủy", "XYZ": "Không rõ"} {
			if got := Present(Detail{Start: at, Status: code}).Status; got != want {
				t.Errorf("Mã %q: muốn %q, nhận %q", code, want, got)
			}
		}
	})
	t.Run("nút hủy theo quyết định của use case", func(t *testing.T) {
		if Present(Detail{Start: at, Status: "CONFIRMED", CanCancel: false}).ShowCancel {
			t.Error("Đơn đã xác nhận nhưng use case nói không được hủy: không hiện nút")
		}
		if !Present(Detail{Start: at, Status: "PENDING", CanCancel: true}).ShowCancel {
			t.Error("Use case nói được hủy: phải hiện nút")
		}
	})
}
