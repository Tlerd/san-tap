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
	if len(items) == 0 {
		return 0, ErrEmpty
	}
	if voucher < 0 {
		return 0, ErrInvalid
	}
	seen := map[string]bool{}
	sum := 0
	for _, it := range items {
		if it.Qty <= 0 || it.Price < 0 {
			return 0, ErrInvalid
		}
		if seen[it.SKU] {
			return 0, ErrDuplicate
		}
		seen[it.SKU] = true
		sum += it.Price * it.Qty
	}
	return max(sum-voucher, 0), nil
}
