package exercise

import (
	"encoding/json"
	"slices"
	"time"
)

type Booking struct {
	CourtID  string
	StartAt  time.Time
	Minutes  int
	PriceVND int
}

// DecodeBooking trả về đơn và tên các field sai (xếp theo ABC).
func DecodeBooking(body []byte) (Booking, []string) {
	var raw map[string]json.RawMessage
	if err := json.Unmarshal(body, &raw); err != nil || raw == nil {
		return Booking{}, []string{"body"}
	}
	var bad []string
	read := func(name string, dst any) bool {
		v, ok := raw[name]
		delete(raw, name)
		if !ok || string(v) == "null" || json.Unmarshal(v, dst) != nil {
			bad = append(bad, name)
			return false
		}
		return true
	}
	var b Booking
	var start string
	if read("courtId", &b.CourtID) && b.CourtID == "" {
		bad = append(bad, "courtId")
	}
	if read("startAt", &start) {
		t, err := time.Parse(time.RFC3339, start)
		if err != nil {
			bad = append(bad, "startAt")
		}
		b.StartAt = t
	}
	if read("minutes", &b.Minutes) && (b.Minutes < 60 || b.Minutes > 180 || b.Minutes%30 != 0) {
		bad = append(bad, "minutes")
	}
	if read("priceVnd", &b.PriceVND) && (b.PriceVND < 10_000 || b.PriceVND > 5_000_000) {
		bad = append(bad, "priceVnd")
	}
	for name := range raw {
		bad = append(bad, name)
	}
	if len(bad) > 0 {
		slices.Sort(bad)
		return Booking{}, bad
	}
	return b, nil
}
