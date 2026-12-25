package exercise

// Refund trả số tiền hoàn khi hủy sân.
func Refund(price, hoursBefore int, byOwner bool) int {
	switch {
	case price <= 0:
		return 0
	case byOwner || hoursBefore >= 24:
		return price
	case hoursBefore >= 2:
		return price / 2
	}
	return 0
}
