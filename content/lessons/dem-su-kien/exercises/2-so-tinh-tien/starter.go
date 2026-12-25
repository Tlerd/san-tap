package exercise

import "time"

var vn = time.FixedZone("ICT", 7*3600)

type Event struct {
	ID, Venue    string
	At, Received time.Time
}

// Statement bản đầu: cắt tháng theo giờ lưu (UTC), không lọc trùng, không chốt kỳ.
func Statement(events []Event, year int, month time.Month, closedAt time.Time) (billed, adjust map[string]int) {
	billed, adjust = map[string]int{}, map[string]int{}
	for _, e := range events {
		if e.At.Year() == year && e.At.Month() == month {
			billed[e.Venue]++
		}
	}
	return billed, adjust
}

// Mismatch bản đầu: chỉ so tổng.
func Mismatch(dashboard, invoice map[string]int) []string {
	a, b := 0, 0
	for _, n := range dashboard {
		a += n
	}
	for _, n := range invoice {
		b += n
	}
	if a != b {
		return []string{"total"}
	}
	return nil
}
