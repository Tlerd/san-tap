package exercise

import (
	"strconv"
	"time"
)

type Detail struct {
	Start     time.Time
	Price     int64
	Status    string
	CanCancel bool
}

type View struct {
	When, Price, Status string
	ShowCancel          bool
}

var vietnam = time.FixedZone("ICT", 7*3600)

var labels = map[string]string{"PENDING": "Chờ xác nhận", "CONFIRMED": "Đã xác nhận", "CANCELLED": "Đã hủy"}

func money(n int64) string {
	if n == 0 {
		return "Miễn phí"
	}
	s := strconv.FormatInt(n, 10)
	for i := len(s) - 3; i > 0; i -= 3 {
		s = s[:i] + "." + s[i:]
	}
	return s + "đ"
}

func Present(d Detail) View {
	status, ok := labels[d.Status]
	if !ok {
		status = "Không rõ"
	}
	return View{
		When:       d.Start.In(vietnam).Format("15:04 02/01/2006"),
		Price:      money(d.Price),
		Status:     status,
		ShowCancel: d.CanCancel,
	}
}
