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

func Can(u User, action string, b Booking) bool {
	switch u.Role {
	case "customer":
		return b.CustomerID == u.ID && (action == "view" || action == "cancel" && !b.Played)
	case "staff":
		return u.VenueID != 0 && b.VenueID == u.VenueID && (action == "view" || action == "confirm" && !b.Played)
	case "owner":
		return b.OwnerID == u.ID && (action == "view" || action == "confirm" || action == "refund")
	}
	return false
}

func View(u User, b Booking) (map[string]any, bool) {
	if !Can(u, "view", b) {
		return nil, false
	}
	out := map[string]any{"id": b.ID, "court": b.Court}
	if u.Role == "customer" || u.Role == "owner" {
		out["price"] = b.Price
	}
	if u.Role == "staff" || u.Role == "owner" {
		out["phone"] = b.Phone
	}
	return out, true
}
