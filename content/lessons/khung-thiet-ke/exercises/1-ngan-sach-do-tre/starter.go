package exercise

type Kind int

const (
	Leaf Kind = iota
	Seq
	Par
)

type Step struct {
	Name string
	Kind Kind
	Ms   int // chỉ dùng cho Leaf
	Kids []Step
}

// Critical trả tổng thời gian và tên các lá trên đường găng.
func Critical(s Step) (int, []string) {
	if s.Kind == Leaf {
		return s.Ms, []string{s.Name}
	}
	total := 0
	var path []string
	for _, k := range s.Kids {
		ms, p := Critical(k)
		total += ms
		path = append(path, p...)
	}
	return total, path
}

// Over trả đường găng khi tổng vượt ngân sách.
func Over(s Step, budget int) []string {
	return nil
}
