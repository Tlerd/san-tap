package exercise

import (
	"fmt"
	"testing"
)

func ids(r []Result) string {
	s := ""
	for _, x := range r {
		s += fmt.Sprintf("%s=%d ", x.ID, x.Score)
	}
	return s
}

func TestRank(t *testing.T) {
	sample := func() []Threat {
		return []Threat{
			{ID: "backup", Likelihood: 1, Impact: 3},
			{ID: "giu-cho", Likelihood: 3, Impact: 2, Controls: []Control{{ID: "limit", L: 2}}},
			{ID: "doi-id", Likelihood: 3, Impact: 3, Controls: []Control{{ID: "authz", L: 5}}},
		}
	}

	t.Run("chưa bật gì thì xếp theo khả năng nhân thiệt hại", func(t *testing.T) {
		got := ids(Rank(sample(), nil))
		if want := "doi-id=9 giu-cho=6 backup=3 "; got != want {
			t.Errorf("muốn %q, nhận %q", want, got)
		}
	})

	t.Run("biện pháp mạnh cũng không đưa rủi ro về 0", func(t *testing.T) {
		got := Rank(sample(), map[string]bool{"authz": true})
		for _, r := range got {
			if r.ID == "doi-id" && r.Score != 3 {
				t.Errorf("doi-id khi bật authz: muốn 1 x 3 = 3, nhận %d. Khả năng không được xuống dưới 1", r.Score)
			}
		}
		if len(got) != 3 {
			t.Errorf("muốn đủ 3 dòng, nhận %d", len(got))
		}
	})

	t.Run("bằng điểm thì thiệt hại lớn đứng trước rồi tới ID", func(t *testing.T) {
		in := []Threat{
			{ID: "c", Likelihood: 3, Impact: 1},
			{ID: "b", Likelihood: 1, Impact: 3},
			{ID: "a", Likelihood: 3, Impact: 1},
		}
		got := ids(Rank(in, nil))
		if want := "b=3 a=3 c=3 "; got != want {
			t.Errorf("muốn %q, nhận %q", want, got)
		}
	})

	t.Run("không sửa dữ liệu của người gọi", func(t *testing.T) {
		in := sample()
		Rank(in, map[string]bool{"authz": true, "limit": true})
		if in[0].ID != "backup" || in[1].Likelihood != 3 || in[2].Likelihood != 3 {
			t.Errorf("Rank đã sửa slice threats: %+v", in)
		}
	})
}
