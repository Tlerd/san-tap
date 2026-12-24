package exercise

import "encoding/json"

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
	return Event{ID: w.ID, Day: w.Day, AmountVND: w.Amount * 1000}, nil
}

func Apply(s *State, raw []byte, replaying bool, mail func(string)) error {
	e, err := Upcast(raw)
	if err != nil {
		return err
	}
	s.Total[e.Day] += e.AmountVND
	mail(e.ID)
	return nil
}
