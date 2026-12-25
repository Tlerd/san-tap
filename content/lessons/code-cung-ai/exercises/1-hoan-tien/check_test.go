package exercise

import "testing"

func TestRefund(t *testing.T) {
	cases := []struct {
		name    string
		price   int
		hours   int
		byOwner bool
		want    int
	}{
		{"AC-1 đúng 24 giờ", 100000, 24, false, 100000},
		{"AC-1 rất sớm", 100000, 200, false, 100000},
		{"AC-2 23 giờ", 100000, 23, false, 50000},
		{"AC-2 đúng 2 giờ", 100000, 2, false, 50000},
		{"AC-2 giá lẻ làm tròn xuống", 100001, 10, false, 50000},
		{"AC-3 1 giờ", 100000, 1, false, 0},
		{"AC-3 đã qua giờ chơi", 100000, -3, false, 0},
		{"AC-4 chủ sân hủy sát giờ", 100000, 0, true, 100000},
		{"AC-4 chủ sân hủy khi còn 10 giờ", 100000, 10, true, 100000},
		{"AC-5 giá âm", -500, 48, false, 0},
		{"AC-5 giá âm do chủ hủy", -500, 1, true, 0},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := Refund(c.price, c.hours, c.byOwner); got != c.want {
				t.Errorf("Refund(%d, %d, %v) = %d, muốn %d", c.price, c.hours, c.byOwner, got, c.want)
			}
		})
	}
}
