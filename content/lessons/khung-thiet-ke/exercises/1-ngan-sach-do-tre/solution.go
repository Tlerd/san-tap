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
		if s.Kind == Seq {
			total += ms
			path = append(path, p...)
		} else if ms > total || path == nil {
			total, path = ms, p
		}
	}
	return total, path
}

// Over trả đường găng khi tổng vượt ngân sách.
func Over(s Step, budget int) []string {
	total, path := Critical(s)
	if total <= budget {
		return nil
	}
	return path
}
