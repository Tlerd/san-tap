package exercise

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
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
	if len(body) > 1024 {
		return ErrBadInput
	}
	var in struct {
		Note    *string `json:"note"`
		Players *int    `json:"players"`
	}
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	if dec.Decode(&in) != nil || dec.Decode(new(any)) != io.EOF {
		return ErrBadInput
	}
	if in.Note != nil && len(*in.Note) > 200 || in.Players != nil && (*in.Players < 1 || *in.Players > 20) {
		return ErrBadInput
	}
	if in.Note != nil {
		b.Note = *in.Note
	}
	if in.Players != nil {
		b.Players = *in.Players
	}
	return nil
}

func View(b Booking, role string) ([]byte, error) {
	if role != "customer" && role != "owner" {
		return nil, ErrRole
	}
	out := map[string]any{"id": b.ID, "note": b.Note, "players": b.Players, "status": b.Status, "priceVnd": b.PriceVND}
	if role == "owner" {
		out["customerPhone"] = b.CustomerPhone
		out["internalMemo"] = b.InternalMemo
	}
	return json.Marshal(out)
}
