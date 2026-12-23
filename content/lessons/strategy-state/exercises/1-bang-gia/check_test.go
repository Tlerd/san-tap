package exercise

import (
	"errors"
	"testing"
)

func slot(start, end int) Slot {
	return Slot{Start: start, End: end, HourNormal: 100000, HourPeak: 200000}
}

func want(t *testing.T, code string, s Slot, v int64) {
	t.Helper()
	got, err := Quote(DefaultRules(), code, s)
	if err != nil || got != v {
		t.Errorf("Giá %q từ phút %d tới %d: muốn %d, nhận %d (lỗi: %v)", code, s.Start, s.End, v, got, err)
	}
}

func TestPricing(t *testing.T) {
	t.Run("giá thường, có cả nửa giờ", func(t *testing.T) {
		want(t, "thuong", slot(600, 690), 150000)
	})

	t.Run("cao điểm tính theo từng ô 30 phút", func(t *testing.T) {
		want(t, "cao-diem", slot(990, 1050), 150000)  // 16:30-17:30
		want(t, "cao-diem", slot(1290, 1350), 150000) // 21:30-22:30
		want(t, "cao-diem", slot(1080, 1200), 400000) // 18:00-20:00
	})

	t.Run("thành viên giảm 10 phần trăm giá cao điểm", func(t *testing.T) {
		want(t, "thanh-vien", slot(990, 1050), 135000)
	})

	t.Run("mã lạ phải báo lỗi, không tự chọn giá", func(t *testing.T) {
		got, err := Quote(DefaultRules(), "vip", slot(600, 660))
		if !errors.Is(err, ErrUnknownRule) {
			t.Errorf("Mã \"vip\": muốn ErrUnknownRule, nhận giá %d và lỗi %v", got, err)
		}
	})

	t.Run("thêm giá giải đấu mà không sửa Quote", func(t *testing.T) {
		rules := DefaultRules()
		rules["giai-dau"] = func(Slot) int64 { return 500000 }
		got, err := Quote(rules, "giai-dau", slot(600, 660))
		if err != nil || got != 500000 {
			t.Errorf("Quote phải tra trong map được truyền vào: muốn 500000, nhận %d (lỗi: %v)", got, err)
		}
	})
}
