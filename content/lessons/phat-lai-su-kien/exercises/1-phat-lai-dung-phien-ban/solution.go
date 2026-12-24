package exercise

import (
	"encoding/json"
	"errors"
	"fmt"
)

type Event struct {
	ID        string
	Day       string
	AmountVND int64
}

// State là dữ liệu của một consumer group.
type State struct {
	Seen  map[string]bool
	Total map[string]int64 // theo ngày, bằng đồng
}

func NewState() *State {
	return &State{Seen: map[string]bool{}, Total: map[string]int64{}}
}

type wire struct {
	ID            string `json:"id"`
	SchemaVersion int    `json:"schemaVersion"`
	Day           string `json:"day"`
	Amount        int64  `json:"amount"`
}

func Upcast(raw []byte) (Event, error) {
	var w wire
	if err := json.Unmarshal(raw, &w); err != nil {
		return Event{}, err
	}
	if w.ID == "" {
		return Event{}, errors.New("thiếu id")
	}
	amount := w.Amount
	switch w.SchemaVersion {
	case 0, 1:
	case 2:
		amount *= 1000
	default:
		return Event{}, fmt.Errorf("phiên bản lạ: %d", w.SchemaVersion)
	}
	return Event{ID: w.ID, Day: w.Day, AmountVND: amount}, nil
}

func Apply(s *State, raw []byte, replaying bool, mail func(string)) error {
	e, err := Upcast(raw)
	if err != nil {
		return err
	}
	if s.Seen[e.ID] {
		return nil
	}
	s.Total[e.Day] += e.AmountVND
	s.Seen[e.ID] = true
	if !replaying {
		mail(e.ID)
	}
	return nil
}
