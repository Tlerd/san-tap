package exercise

type Feature struct {
	Name    string
	Private bool // dữ liệu có chủ: người khác không được xem hay sửa
}

type Criterion struct {
	ID, Feature string
	When, Want  string
	Denied      bool // ca mà hệ thống phải từ chối
}

// Lint bản đầu: chỉ cần tính năng được nhắc tới là coi như ổn.
func Lint(features []Feature, criteria []Criterion) []string {
	seen := map[string]bool{}
	for _, c := range criteria {
		seen[c.Feature] = true
	}
	var out []string
	for _, f := range features {
		if !seen[f.Name] {
			out = append(out, "thieu:"+f.Name)
		}
	}
	return out
}
