package exercise

import (
	"encoding/json"
	"time"
)

type Booking struct {
	ID, VenueID, CourtID string
	CustomerName, Phone  string
	StartAt              time.Time
	PriceVND             int
}

type Event struct {
	ID   string          `json:"event_id"`
	Type string          `json:"type"`
	Time time.Time       `json:"time"`
	Data json.RawMessage `json:"data"`
}

// BuildEvent hiện chỉ phát ID: mọi bên nghe phải gọi lại database.
func BuildEvent(eventID, typ string, b Booking, occurredAt time.Time) (Event, error) {
	data, err := json.Marshal(map[string]string{"booking_id": b.ID})
	return Event{ID: eventID, Type: typ, Time: time.Now(), Data: data}, err
}

type Revenue struct {
	Total map[string]int // "venue_id/2026-03-01" -> tiền
}

func NewRevenue() *Revenue { return &Revenue{Total: map[string]int{}} }

// Handle chưa làm gì.
func (r *Revenue) Handle(e Event) error {
	return nil
}
