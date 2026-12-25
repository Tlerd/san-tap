package exercise

import (
	"slices"
	"testing"
)

func TestPlan(t *testing.T) {
	local := []Commit{{"a1", true}, {"b2", false}, {"c3", false}}
	shared := []Commit{{"a1", true}, {"b2", true}, {"c3", true}}
	mixed := []Commit{{"a1", true}, {"b2", true}, {"c3", false}}
	cases := []struct {
		name  string
		h     []Commit
		n     int
		dirty bool
		want  []string
		hint  string
	}{
		{"chưa đẩy thì lùi mềm", local, 2, false, []string{"git reset --soft HEAD~2"}, "--hard sẽ vứt việc dở"},
		{"chưa đẩy, còn việc dở vẫn lùi mềm", local, 1, true, []string{"git reset --soft HEAD~1"}, "reset --soft không đụng file nên không cần stash"},
		{"đã đẩy thì revert mới nhất trước", shared, 2, false, []string{"git revert --no-edit c3", "git revert --no-edit b2"}, "commit sau dựa trên commit trước, nên gỡ từ trên xuống"},
		{"chỉ một trong n đã đẩy vẫn phải revert", mixed, 2, false, []string{"git revert --no-edit c3", "git revert --no-edit b2"}, "đừng chỉ nhìn commit mới nhất"},
		{"revert khi còn việc dở thì stash rồi trả lại", shared, 1, true, []string{"git stash push -u", "git revert --no-edit c3", "git stash pop"}, "revert cần cây làm việc sạch"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := Plan(c.h, c.n, c.dirty); !slices.Equal(got, c.want) {
				t.Errorf("Muốn %q, nhận %q: %s", c.want, got, c.hint)
			}
		})
	}
	t.Run("n vô lý thì không đề xuất gì", func(t *testing.T) {
		for _, n := range []int{0, -1, 4} {
			if got := Plan(local, n, false); got != nil {
				t.Errorf("n = %d với 3 commit: muốn nil, nhận %q", n, got)
			}
		}
	})
}
