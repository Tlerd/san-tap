package exercise

type Field struct {
	Number int
	Name   string
	Type   string
}

type Message struct {
	Fields          []Field
	ReservedNumbers []int
	ReservedNames   []string
}

type Violation struct {
	Number int
	Code   string
}

// Breaking bản đầu: chỉ xem field cũ còn tên trong bản mới không.
func Breaking(old, new Message) []Violation {
	names := map[string]bool{}
	for _, f := range new.Fields {
		names[f.Name] = true
	}
	var out []Violation
	for _, o := range old.Fields {
		if !names[o.Name] {
			out = append(out, Violation{o.Number, "NAME_NOT_RESERVED"})
		}
	}
	return out
}
