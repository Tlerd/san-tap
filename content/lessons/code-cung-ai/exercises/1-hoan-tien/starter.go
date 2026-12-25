package exercise

// Refund trả số tiền hoàn khi hủy sân.
func Refund(price, hoursBefore int, byOwner bool) int {
	if hoursBefore > 24 {
		return price
	}
	if hoursBefore > 2 {
		return (price + 1) / 2
	}
	if byOwner {
		return price
	}
	return 0
}
