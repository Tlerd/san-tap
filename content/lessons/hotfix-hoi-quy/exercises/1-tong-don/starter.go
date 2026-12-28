package exercise

import "errors"

var (
	ErrEmpty     = errors.New("đơn không có món")
	ErrInvalid   = errors.New("số liệu không hợp lệ")
	ErrDuplicate = errors.New("trùng món")
)

type Item struct {
	SKU   string
	Price int
	Qty   int
}

func Total(items []Item, voucher int) (int, error) {
	sum := 0
	for _, it := range items {
		sum += it.Price * it.Qty
	}
	return sum - voucher, nil
}
