package exercise

type Resource struct {
	Attrs          map[string]string
	ForceNew       []string // thuộc tính không sửa tại chỗ được
	PreventDestroy bool
}

type Change struct {
	Addr, Action string // Action: create, update, replace, delete
}

func Plan(desired map[string]Resource, state []string, real map[string]map[string]string) ([]Change, error) {
	// TODO: refresh từ real, rồi so với desired
	return nil, nil
}
