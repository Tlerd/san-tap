package exercise

import (
	"encoding/json"
	"errors"
)

var (
	ErrBadInput = errors.New("dữ liệu không hợp lệ")
	ErrRole     = errors.New("vai không hợp lệ")
)

type Booking struct {
	ID            int    `json:"id"`
	Note          string `json:"note"`
	Players       int    `json:"players"`
	Status        string `json:"status"`
	PriceVND      int    `json:"priceVnd"`
	CustomerPhone string `json:"customerPhone"`
	InternalMemo  string `json:"internalMemo"`
}

func ApplyPatch(b *Booking, body []byte) error {
	return json.Unmarshal(body, b)
}

func View(b Booking, role string) ([]byte, error) {
	return json.Marshal(b)
}
