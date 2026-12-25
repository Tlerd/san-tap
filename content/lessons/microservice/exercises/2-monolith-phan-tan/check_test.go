package exercise

import (
	"slices"
	"testing"
)

func only(got []string, prefix string) []string {
	var out []string
	for _, g := range got {
		if len(g) >= len(prefix) && g[:len(prefix)] == prefix {
			out = append(out, g)
		}
	}
	return out
}

func TestSmells(t *testing.T) {
	t.Run("một bên ghi, bên kia đọc thẳng bảng cũng là chung", func(t *testing.T) {
		got := Smells([]Service{
			{Name: "booking", Writes: []string{"booking", "court"}},
			{Name: "matching", Reads: []string{"booking"}, Writes: []string{"match"}},
			{Name: "report", Reads: []string{"holiday"}},
			{Name: "search", Reads: []string{"holiday", "court"}},
		}, nil, 0.5)
		want := []string{"shared-table:booking", "shared-table:court"}
		if !slices.Equal(got, want) {
			t.Errorf("Muốn %v (holiday chỉ được đọc), nhận %v", want, got)
		}
	})

	t.Run("vòng gọi gián tiếp cũng bị bắt", func(t *testing.T) {
		got := Smells([]Service{
			{Name: "c", Calls: []string{"a"}},
			{Name: "a", Calls: []string{"b"}},
			{Name: "b", Calls: []string{"c"}},
			{Name: "d", Calls: []string{"a"}},
		}, nil, 0.5)
		want := []string{"cycle:a", "cycle:b", "cycle:c"}
		if !slices.Equal(got, want) {
			t.Errorf("a, b, c gọi vòng; d chỉ gọi vào vòng. Muốn %v, nhận %v", want, got)
		}
	})

	two := []Service{{Name: "pay"}, {Name: "booking"}, {Name: "sms"}}

	t.Run("phát hành khóa bước", func(t *testing.T) {
		rel := [][]string{{"booking", "pay"}, {"booking", "pay"}, {"booking"}, {"booking"}, {"sms"}}
		got := only(Smells(two, rel, 0.8), "lockstep:")
		if !slices.Equal(got, []string{"lockstep:booking+pay"}) {
			t.Errorf("pay chưa lần nào đi một mình (2/2). Muốn [lockstep:booking+pay], nhận %v", got)
		}
	})

	t.Run("thỉnh thoảng đi chung thì không sao", func(t *testing.T) {
		rel := [][]string{{"booking", "pay"}, {"booking"}, {"pay"}, {"booking"}, {"pay"}}
		if got := Smells(two, rel, 0.8); len(got) != 0 {
			t.Errorf("Chung 1 trên 3 đợt, sms chưa phát hành. Muốn rỗng, nhận %v", got)
		}
	})
}
