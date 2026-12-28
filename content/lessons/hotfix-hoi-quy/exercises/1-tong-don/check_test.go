package exercise

import (
	"errors"
	"testing"
)

func TestTotal(t *testing.T) {
	racket := Item{SKU: "vot", Price: 25000, Qty: 2}
	water := Item{SKU: "nuoc", Price: 10000, Qty: 1}
	cases := []struct {
		name    string
		items   []Item
		voucher int
		want    int
		err     error
	}{
		{"đơn thường", []Item{racket, water}, 5000, 55000, nil},
		{"giảm đúng bằng tiền hàng", []Item{racket}, 50000, 0, nil},
		{"giảm lớn hơn tiền hàng thì trả 0", []Item{racket}, 80000, 0, nil},
		{"món giá 0 vẫn hợp lệ", []Item{water, {SKU: "tang", Price: 0, Qty: 1}}, 0, 10000, nil},
		{"đơn rỗng", nil, 0, 0, ErrEmpty},
		{"số lượng bằng 0", []Item{{SKU: "vot", Price: 25000, Qty: 0}}, 0, 0, ErrInvalid},
		{"số lượng âm sau một món đúng", []Item{water, {SKU: "vot", Price: 25000, Qty: -1}}, 0, 0, ErrInvalid},
		{"giá âm", []Item{{SKU: "vot", Price: -5000, Qty: 1}}, 0, 0, ErrInvalid},
		{"mã giảm âm làm tăng tiền", []Item{water}, -5000, 0, ErrInvalid},
		{"hai dòng cùng một món", []Item{water, racket, water}, 0, 0, ErrDuplicate},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, err := Total(c.items, c.voucher)
			if !errors.Is(err, c.err) || got != c.want {
				t.Errorf("Muốn (%d, %v), nhận (%d, %v)", c.want, c.err, got, err)
			}
		})
	}
}
