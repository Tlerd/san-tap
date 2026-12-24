package exercise

import (
	"slices"
	"strconv"
)

const MaxDepth = 10

type Event struct {
	ID, Type, Reason           string
	CorrelationID, CausationID string
	Depth                      int
}

// Draft là điều một luật muốn phát, chưa có phong bì.
type Draft struct{ Type, Reason string }

type Rule func(Event) []Draft

// Run phát sự kiện cho mọi luật theo thứ tự. Đã cho sẵn. Trần 1000 để test không treo.
func Run(root Event, rules ...Rule) []Event {
	log := []Event{root}
	for i := 0; i < len(log) && len(log) < 1000; i++ {
		for _, rule := range rules {
			for _, d := range rule(log[i]) {
				if child, ok := Caused(log[i], root.ID+"."+strconv.Itoa(len(log)), d); ok {
					log = append(log, child)
				}
			}
		}
	}
	return log
}

// Promotion cho sẵn: giá đổi thì sửa 2 khung giờ.
func Promotion(e Event) []Draft {
	if e.Type != "PriceChanged" {
		return nil
	}
	d := Draft{Type: "SlotChanged", Reason: "promotion"}
	return []Draft{d, d}
}

func Root(id string, d Draft) Event {
	return Event{ID: id, Type: d.Type, Reason: d.Reason, CorrelationID: id}
}

func Caused(parent Event, id string, d Draft) (Event, bool) {
	child := Event{ID: id, Type: d.Type, Reason: d.Reason,
		CorrelationID: parent.CorrelationID, CausationID: parent.ID, Depth: parent.Depth + 1}
	return child, child.Depth <= MaxDepth
}

func Pricing(e Event) []Draft {
	if e.Type != "SlotChanged" || e.Reason == "promotion" {
		return nil
	}
	return []Draft{{Type: "PriceChanged", Reason: "reprice"}}
}

func Path(log []Event, id string) []string {
	byID := map[string]Event{}
	for _, e := range log {
		byID[e.ID] = e
	}
	var path []string
	for e, ok := byID[id]; ok; e, ok = byID[e.CausationID] {
		path = append(path, e.Type)
	}
	slices.Reverse(path)
	return path
}
