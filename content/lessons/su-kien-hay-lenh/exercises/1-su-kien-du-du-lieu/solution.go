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

type bookingData struct {
	BookingID string    `json:"booking_id"`
	VenueID   string    `json:"venue_id"`
	CourtID   string    `json:"court_id"`
	StartAt   time.Time `json:"start_at"`
	PriceVND  int       `json:"price_vnd"`
}

var vietnam = time.FixedZone("ICT", 7*3600)

func BuildEvent(eventID, typ string, b Booking, occurredAt time.Time) (Event, error) {
	data, err := json.Marshal(bookingData{b.ID, b.VenueID, b.CourtID, b.StartAt, b.PriceVND})
	return Event{ID: eventID, Type: typ, Time: occurredAt, Data: data}, err
}

type Revenue struct {
	Total map[string]int // "venue_id/2026-03-01" -> tiền
	seen  map[string]bool
}

func NewRevenue() *Revenue { return &Revenue{Total: map[string]int{}, seen: map[string]bool{}} }

func (r *Revenue) Handle(e Event) error {
	sign := 0
	switch e.Type {
	case "BookingConfirmed":
		sign = 1
	case "BookingCancelled":
		sign = -1
	default:
		return nil
	}
	if r.seen[e.ID] {
		return nil
	}
	var d bookingData
	if err := json.Unmarshal(e.Data, &d); err != nil {
		return err
	}
	r.Total[d.VenueID+"/"+d.StartAt.In(vietnam).Format("2006-01-02")] += sign * d.PriceVND
	r.seen[e.ID] = true
	return nil
}
