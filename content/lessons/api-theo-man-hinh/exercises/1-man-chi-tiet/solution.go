package exercise

import "errors"

var ErrNotFound = errors.New("không tìm thấy")

// Các "dòng database". Không được đổi.
type Booking struct {
	ID, UserID, CourtID, Status, Commission int
	PlayerIDs                               []int
}

type Court struct {
	ID                       int
	Name, VenueName, Address string
}

type User struct {
	ID          int
	Name, Phone string
}

type Store interface {
	Booking(id int) (Booking, error)
	Court(id int) (Court, error)
	// Users trả các user có id trong danh sách, thứ tự không bảo đảm.
	Users(ids []int) ([]User, error)
}

// Hình dạng trả cho client.
type CourtView struct {
	Name      string `json:"name"`
	VenueName string `json:"venueName"`
	Address   string `json:"address"`
}

type PlayerView struct {
	Name string `json:"name"`
}

type Detail struct {
	ID      int          `json:"id"`
	Status  string       `json:"status"`
	Court   CourtView    `json:"court"`
	Players []PlayerView `json:"players"`
}

// BuildDetail ghép dữ liệu cho màn Chi tiết đơn.
func BuildDetail(store Store, userID, bookingID int) (Detail, error) {
	b, err := store.Booking(bookingID)
	if err != nil {
		return Detail{}, err
	}
	if b.UserID != userID {
		return Detail{}, ErrNotFound
	}
	c, err := store.Court(b.CourtID)
	if err != nil {
		return Detail{}, err
	}
	users, err := store.Users(b.PlayerIDs)
	if err != nil {
		return Detail{}, err
	}
	byID := map[int]User{}
	for _, u := range users {
		byID[u.ID] = u
	}
	players := make([]PlayerView, 0, len(b.PlayerIDs))
	for _, id := range b.PlayerIDs {
		players = append(players, PlayerView{Name: byID[id].Name})
	}
	status := [...]string{"pending", "confirmed", "cancelled"}[b.Status]
	return Detail{
		ID:      b.ID,
		Status:  status,
		Court:   CourtView{Name: c.Name, VenueName: c.VenueName, Address: c.Address},
		Players: players,
	}, nil
}
