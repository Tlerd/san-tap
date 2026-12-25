package exercise

import (
	"encoding/json"
	"time"
)

type Booking struct {
	CourtID  string
	StartAt  time.Time
	Minutes  int
	PriceVND int
}

// DecodeBooking trả về đơn và tên các field sai (xếp theo ABC).
// Bản hiện tại tin mọi thứ client gửi.
func DecodeBooking(body []byte) (Booking, []string) {
	var in struct {
		CourtID  string    `json:"courtId"`
		StartAt  time.Time `json:"startAt"`
		Minutes  int       `json:"minutes"`
		PriceVND int       `json:"priceVnd"`
	}
	if err := json.Unmarshal(body, &in); err != nil {
		return Booking{}, []string{"body"}
	}
	return Booking{in.CourtID, in.StartAt, in.Minutes, in.PriceVND}, nil
}
