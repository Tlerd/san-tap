package exercise

import (
	"fmt"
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

// Bản cũ: định dạng theo múi giờ có sẵn và tự đoán luật hủy.
func Present(d Detail) View {
	return View{
		When:       d.Start.Format("15:04 02/01/2006"),
		Price:      fmt.Sprintf("%dđ", d.Price),
		Status:     d.Status,
		ShowCancel: d.Status == "CONFIRMED",
	}
}
