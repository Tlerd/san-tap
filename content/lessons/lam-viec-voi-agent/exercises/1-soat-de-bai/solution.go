package exercise

import (
	"slices"
	"strings"
)

type Feature struct {
	Name    string
	Private bool // dữ liệu có chủ: người khác không được xem hay sửa
}

type Criterion struct {
	ID, Feature string
	When, Want  string
	Denied      bool // ca mà hệ thống phải từ chối
}

func vague(c Criterion) bool {
	if strings.TrimSpace(c.When) == "" || strings.TrimSpace(c.Want) == "" {
		return true
	}
	want := strings.ToLower(c.Want)
	for _, p := range []string{"hoạt động tốt", "chạy đúng", "hợp lý"} {
		if strings.Contains(want, p) {
			return true
		}
	}
	return false
}

func Lint(features []Feature, criteria []Criterion) []string {
	known := map[string]bool{}
	for _, f := range features {
		known[f.Name] = true
	}
	covered, denied := map[string]bool{}, map[string]bool{}
	var out []string
	for _, c := range criteria {
		if !known[c.Feature] {
			out = append(out, "la:"+c.ID)
		}
		if vague(c) {
			out = append(out, "mo-ho:"+c.ID)
			continue
		}
		covered[c.Feature] = true
		if c.Denied {
			denied[c.Feature] = true
		}
	}
	for _, f := range features {
		if !covered[f.Name] {
			out = append(out, "thieu:"+f.Name)
		} else if f.Private && !denied[f.Name] {
			out = append(out, "tu-choi:"+f.Name)
		}
	}
	slices.Sort(out)
	return out
}
