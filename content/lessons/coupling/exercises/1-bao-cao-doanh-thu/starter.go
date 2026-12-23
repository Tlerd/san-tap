package exercise

import (
	"fmt"
)

type Booking struct {
	Court     string
	Hours     int
	HourPrice int64 // đồng
	Status    string
}

// Price: tiền của một lượt, tính bằng đồng. Bạn viết.
func Price(b Booking) int64 {
	return 0
}

// PriceText là chuỗi hiện trên màn hình chọn giờ.
func PriceText(b Booking) string {
	return fmt.Sprintf("%dđ", b.HourPrice*int64(b.Hours))
}

// Revenue đang đọc ngược chuỗi của màn hình: đây là chỗ cần sửa.
func Revenue(bs []Booking) int64 {
	var total int64
	for _, b := range bs {
		var v int64
		fmt.Sscanf(PriceText(b), "%dđ", &v)
		total += v
	}
	return total
}

func Report(bs []Booking, format func(int64) string) string {
	return fmt.Sprintf("Doanh thu: %dđ", Revenue(bs))
}

func InvoiceLine(b Booking, format func(int64) string) string {
	return b.Court + ": " + PriceText(b)
}
