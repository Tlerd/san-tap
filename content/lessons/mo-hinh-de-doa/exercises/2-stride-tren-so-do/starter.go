package exercise

type Node struct {
	ID   string
	Kind string // external, process, store, log
	Zone string // vùng tin cậy, ví dụ "internet", "app", "data"
}

type Flow struct {
	ID       string
	From, To string
}

// Analyze trả chữ STRIDE cho từng phần tử và các mũi tên cắt ranh giới tin cậy.
func Analyze(nodes []Node, flows []Flow) (letters map[string]string, crossing []string, err error) {
	letters = map[string]string{}
	for _, n := range nodes {
		letters[n.ID] = "STRIDE"
	}
	return letters, nil, nil
}
