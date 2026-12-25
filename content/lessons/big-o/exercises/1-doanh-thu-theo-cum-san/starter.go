package exercise

type Court struct{ ID, VenueID int }
type Booking struct{ CourtID, Price int }

// Revenue trả tổng tiền theo cụm sân.
func Revenue(courts []Court, bookings []Booking) map[int]int {
	total := map[int]int{}
	for _, b := range bookings {
		for _, c := range courts {
			if c.ID == b.CourtID {
				total[c.VenueID] += b.Price
				break
			}
		}
	}
	return total
}
