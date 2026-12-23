package exercise

import "sort"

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

func matches(selector, labels map[string]string) bool {
	for k, v := range selector {
		if labels[k] != v {
			return false
		}
	}
	return true
}

func Reconcile(want Want, pods []Pod) []Action {
	var out []Action
	var active []Pod
	for _, p := range pods {
		switch {
		case !matches(want.Selector, p.Labels) || p.Deleting:
		case p.Phase == "Failed" || p.Phase == "Succeeded":
			out = append(out, Action{Kind: "delete", Name: p.Name})
		default:
			active = append(active, p)
		}
	}
	for i := len(active); i < want.Replicas; i++ {
		out = append(out, Action{Kind: "create"})
	}
	if extra := len(active) - want.Replicas; extra > 0 {
		sort.SliceStable(active, func(i, j int) bool { return !active[i].Ready && active[j].Ready })
		for _, p := range active[:extra] {
			out = append(out, Action{Kind: "delete", Name: p.Name})
		}
	}
	return out
}
