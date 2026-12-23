package exercise

type Booking struct {
	Court     string
	Hours     int
	HourPrice int64 // đồng
	Status    string
}

// Price là sự thật: một con số, đơn vị đồng.
func Price(b Booking) int64 {
	return b.HourPrice * int64(b.Hours)
}

func Revenue(bs []Booking) int64 {
	var total int64
	for _, b := range bs {
		if b.Status == "CONFIRMED" {
			total += Price(b)
		}
	}
	return total
}

func Report(bs []Booking, format func(int64) string) string {
	return "Doanh thu: " + format(Revenue(bs))
}

func InvoiceLine(b Booking, format func(int64) string) string {
	return b.Court + ": " + format(Price(b))
}
