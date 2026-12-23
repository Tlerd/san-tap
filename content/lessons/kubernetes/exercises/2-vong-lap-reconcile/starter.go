package exercise

type Pod struct {
	Name     string
	Labels   map[string]string
	Phase    string // Pending, Running, Succeeded, Failed
	Ready    bool
	Deleting bool
}

type Want struct {
	Replicas int
	Selector map[string]string
}

type Action struct {
	Kind string // "create" hoặc "delete"
	Name string
}

// Reconcile đang chỉ đếm Pod Ready. Chuyện gì xảy ra khi Pod mới còn đang khởi động?
func Reconcile(want Want, pods []Pod) []Action {
	ready := 0
	for _, p := range pods {
		if p.Ready {
			ready++
		}
	}
	var out []Action
	for i := ready; i < want.Replicas; i++ {
		out = append(out, Action{Kind: "create"})
	}
	return out
}
