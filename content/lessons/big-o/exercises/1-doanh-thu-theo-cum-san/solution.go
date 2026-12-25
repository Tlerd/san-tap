package exercise

type Court struct{ ID, VenueID int }
type Booking struct{ CourtID, Price int }

// Revenue trả tổng tiền theo cụm sân.
func Revenue(courts []Court, bookings []Booking) map[int]int {
	venueOf := make(map[int]int, len(courts))
	for _, c := range courts {
		venueOf[c.ID] = c.VenueID
	}
	total := map[int]int{}
	for _, b := range bookings {
		if v, ok := venueOf[b.CourtID]; ok {
			total[v] += b.Price
		}
	}
	return total
}
