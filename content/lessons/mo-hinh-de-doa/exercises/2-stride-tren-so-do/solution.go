package exercise

import "fmt"

type Node struct {
	ID   string
	Kind string // external, process, store, log
	Zone string // vùng tin cậy, ví dụ "internet", "app", "data"
}

type Flow struct {
	ID       string
	From, To string
}

var perKind = map[string]string{"external": "SR", "process": "STRIDE", "store": "TID", "log": "TRID"}

// Analyze trả chữ STRIDE cho từng phần tử và các mũi tên cắt ranh giới tin cậy.
func Analyze(nodes []Node, flows []Flow) (letters map[string]string, crossing []string, err error) {
	letters = map[string]string{}
	byID := map[string]Node{}
	for _, n := range nodes {
		byID[n.ID] = n
		letters[n.ID] = perKind[n.Kind]
	}
	for _, f := range flows {
		from, okFrom := byID[f.From]
		to, okTo := byID[f.To]
		if !okFrom || !okTo {
			return nil, nil, fmt.Errorf("mũi tên %s trỏ tới nút không tồn tại", f.ID)
		}
		letters[f.ID] = "TID"
		if from.Zone != to.Zone {
			crossing = append(crossing, f.ID)
		}
	}
	return letters, crossing, nil
}
