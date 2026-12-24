package exercise

import "errors"

var ErrUnknownMethod = errors.New("không biết cách trả tiền này")

type Receipt struct {
	Total  int64
	Status string
}

const (
	holdFee       int64 = 10_000
	freeHoldFrom  int64 = 400_000
	cashHandleFee int64 = 5_000
)

// HoldFee đổi khi luật phí giữ chỗ đổi.
func HoldFee(subtotal int64) int64 {
	if subtotal >= freeHoldFrom {
		return 0
	}
	return holdFee
}

func Checkout(method string, subtotal int64) (Receipt, error) {
	total := subtotal + HoldFee(subtotal)
	switch method {
	case "tien-mat":
		return Receipt{total + cashHandleFee, "CHO_THU"}, nil
	case "chuyen-khoan":
		return Receipt{total, "CHO_XAC_NHAN"}, nil
	case "vi":
		return Receipt{total, "DA_TRA"}, nil
	}
	return Receipt{}, ErrUnknownMethod
}
