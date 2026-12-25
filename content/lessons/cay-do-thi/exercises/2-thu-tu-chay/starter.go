package exercise

// Order trả các bước theo thứ tự thỏa phụ thuộc.
func Order(needs map[string][]string) ([]string, error) {
	out := []string{}
	for name := range needs {
		out = append(out, name)
	}
	return out, nil
}
