package exercise

type User struct {
	ID      int
	Role    string
	VenueID int // cụm sân của nhân viên, 0 nếu không có
}

type Booking struct {
	ID, CustomerID, VenueID, OwnerID int
	Court, Phone                     string
	Price                            int
	Played                           bool
}

// Can hiện chỉ xét vai: cho mọi người trong khu quản lý làm mọi thứ.
func Can(u User, action string, b Booking) bool {
	if u.Role == "customer" {
		return b.CustomerID == u.ID
	}
	return true
}

func View(u User, b Booking) (map[string]any, bool) {
	return map[string]any{"id": b.ID, "court": b.Court, "price": b.Price, "phone": b.Phone}, Can(u, "view", b)
}
