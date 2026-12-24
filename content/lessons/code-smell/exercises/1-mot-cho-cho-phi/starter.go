package exercise

import "errors"

var ErrUnknownMethod = errors.New("không biết cách trả tiền này")

type Receipt struct {
	Total  int64
	Status string
}

// HoldFee: viết luật phí giữ chỗ ở đây.
func HoldFee(subtotal int64) int64 {
	return 0
}

// Bản cũ: mỗi nhánh tự chép luật phí.
func Checkout(method string, subtotal int64) (Receipt, error) {
	switch method {
	case "tien-mat":
		fee := int64(10_000)
		return Receipt{subtotal + fee + 5_000, "CHO_THU"}, nil
	case "chuyen-khoan":
		fee := int64(10_000)
		return Receipt{subtotal + fee, "CHO_XAC_NHAN"}, nil
	}
	return Receipt{}, ErrUnknownMethod
}
