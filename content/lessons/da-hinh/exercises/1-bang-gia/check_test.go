package exercise

import (
	"errors"
	"testing"
)

// Một gói mới mà code của bạn chưa từng thấy.
type promo struct{ price int }

func (p promo) Price(Booking) int { return p.price }

func TestPricing(t *testing.T) {
	two := Booking{Hours: 2}
	t.Run("giá theo giờ và giá cao điểm", func(t *testing.T) {
		if got := (Flat{PerHour: 80000}).Price(two); got != 160000 {
			t.Errorf("Flat 2 giờ × 80000: muốn 160000, nhận %d", got)
		}
		rule := ByTime{Normal: 80000, Peak: 120000}
		if got := rule.Price(two); got != 160000 {
			t.Errorf("ByTime ngoài cao điểm: muốn 160000, nhận %d", got)
		}
		if got := rule.Price(Booking{Hours: 2, Peak: true}); got != 240000 {
			t.Errorf("ByTime cao điểm: muốn 240000, nhận %d", got)
		}
	})
	t.Run("giảm giá bọc được mọi Rule, kể cả bọc hai lớp", func(t *testing.T) {
		once := Discount{Base: Flat{PerHour: 100000}, Percent: 10}
		if got := once.Price(two); got != 180000 {
			t.Errorf("Giảm 10%% của 200000: muốn 180000, nhận %d", got)
		}
		if got := (Discount{Base: once, Percent: 50}).Price(two); got != 90000 {
			t.Errorf("Bọc thêm lớp giảm 50%%: muốn 90000, nhận %d", got)
		}
		if got := (Discount{Base: promo{1000}, Percent: 25}).Price(two); got != 750 {
			t.Errorf("Discount bọc gói mới: muốn 750, nhận %d. Hãy gọi Base.Price", got)
		}
	})
	t.Run("chọn giá rẻ nhất, kể cả gói mới", func(t *testing.T) {
		got, ok := Cheapest(two, Flat{PerHour: 80000}, promo{price: 99000}, ByTime{Normal: 90000})
		if !ok || got != 99000 {
			t.Errorf("Muốn 99000 của gói mới, nhận %d, %v", got, ok)
		}
		if got, ok := Cheapest(two, promo{price: 500}); !ok || got != 500 {
			t.Errorf("Một gói duy nhất: muốn 500, nhận %d, %v", got, ok)
		}
		if _, ok := Cheapest(two); ok {
			t.Error("Không có gói nào: muốn ok = false")
		}
	})
	t.Run("giờ hợp lệ thì err phải bằng nil", func(t *testing.T) {
		if err := Check(two); err != nil {
			t.Errorf("Check 2 giờ: muốn err == nil, nhưng err != nil. Interface đang chứa một con trỏ nil kiểu *HoursError")
		}
	})
	t.Run("giờ sai trả HoursError", func(t *testing.T) {
		err := Check(Booking{Hours: 0})
		var he *HoursError
		if !errors.As(err, &he) || he == nil || he.Hours != 0 {
			t.Errorf("Check 0 giờ: muốn *HoursError với Hours = 0, nhận %v", err)
		}
	})
}
