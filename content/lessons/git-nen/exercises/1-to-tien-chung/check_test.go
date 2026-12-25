package exercise

import (
	"slices"
	"testing"
)

func TestMergeBases(t *testing.T) {
	cases := []struct {
		name, a, b string
		g          map[string][]string
		want       []string
		hint       string
	}{
		{"hai nhánh tách nhau ở C", "D", "F",
			map[string][]string{"B": {"A"}, "C": {"B"}, "D": {"C"}, "E": {"C"}, "F": {"E"}},
			[]string{"C"}, "B và A cũng chung nhưng cũ hơn C"},
		{"một bên là tổ tiên của bên kia", "B", "D",
			map[string][]string{"B": {"A"}, "C": {"B"}, "D": {"C"}},
			[]string{"B"}, "commit là tổ tiên của chính nó, đây là trường hợp fast-forward"},
		{"cùng một commit", "B", "B",
			map[string][]string{"B": {"A"}},
			[]string{"B"}, "merge base của B với B là B"},
		{"đường tắt tới commit cũ không làm nó thành merge base", "M", "N",
			map[string][]string{"X": {"R"}, "Y": {"X"}, "Z": {"Y"}, "M": {"X", "Z"}, "N": {"X", "Z"}},
			[]string{"Z"}, "X gần M hơn về số bước nhưng Z là con cháu của X. Gần nhất không tính bằng số bước"},
		{"merge chéo có hai merge base", "A", "B",
			map[string][]string{"P": {"R"}, "Q": {"R"}, "A": {"P", "Q"}, "B": {"Q", "P"}},
			[]string{"P", "Q"}, "P và Q không ai là tổ tiên của ai, trả cả hai theo bảng chữ cái"},
		{"hai lịch sử không liên quan", "B", "D",
			map[string][]string{"B": {"A"}, "D": {"C"}},
			[]string{}, "không có tổ tiên chung thì trả danh sách rỗng"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got := MergeBases(c.g, c.a, c.b)
			if len(got) != len(c.want) || !slices.Equal(got, c.want) && len(c.want) > 0 {
				t.Errorf("MergeBases(%s, %s): muốn %v, nhận %v. %s", c.a, c.b, c.want, got, c.hint)
			}
		})
	}
}
