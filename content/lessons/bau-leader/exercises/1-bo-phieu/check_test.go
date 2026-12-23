package exercise

import "testing"

func TestVote(t *testing.T) {
	req := func(c string, term, lastTerm uint64, idx int) VoteReq {
		return VoteReq{Candidate: c, Term: term, LastTerm: lastTerm, LastIndex: idx}
	}
	t.Run("term cũ bị từ chối và được báo term hiện tại", func(t *testing.T) {
		v := &Voter{Term: 5, LastTerm: 4, LastIndex: 3}
		term, ok := v.HandleVote(req("A", 4, 4, 3))
		if ok || term != 5 || v.Term != 5 {
			t.Errorf("Muốn (5, false) và giữ term 5, nhận (%d, %v), term %d", term, ok, v.Term)
		}
	})
	t.Run("mỗi term chỉ một phiếu", func(t *testing.T) {
		v := &Voter{Term: 1}
		if _, ok := v.HandleVote(req("A", 2, 0, 0)); !ok {
			t.Fatal("Phiếu đầu tiên của term 2 muốn đồng ý")
		}
		if _, ok := v.HandleVote(req("B", 2, 0, 0)); ok {
			t.Error("Đã bầu A trong term 2 mà còn bầu B: hai leader có thể cùng xuất hiện")
		}
		if _, ok := v.HandleVote(req("A", 2, 0, 0)); !ok {
			t.Error("A hỏi lại (câu trả lời có thể lạc) thì vẫn phải đồng ý")
		}
	})
	t.Run("term mới xóa phiếu cũ", func(t *testing.T) {
		v := &Voter{Term: 2, VotedFor: "A"}
		if term, ok := v.HandleVote(req("B", 3, 0, 0)); !ok || term != 3 {
			t.Errorf("Term 3 là nhiệm kỳ mới, muốn (3, true), nhận (%d, %v)", term, ok)
		}
	})
	t.Run("log cũ hơn thì không bầu dù dài hơn", func(t *testing.T) {
		v := &Voter{Term: 7, LastTerm: 6, LastIndex: 12}
		if _, ok := v.HandleVote(req("A", 8, 5, 30)); ok {
			t.Error("Term cuối 5 cũ hơn 6: phải so LastTerm trước độ dài")
		}
		if v.Term != 8 || v.VotedFor != "" {
			t.Errorf("Vẫn phải nhận term 8 và chưa bầu ai, nhận term %d, VotedFor %q", v.Term, v.VotedFor)
		}
		if _, ok := v.HandleVote(req("B", 8, 6, 12)); !ok {
			t.Error("B có log bằng mình và term 8 chưa bầu ai, muốn đồng ý")
		}
	})
	t.Run("cùng term cuối thì log ngắn hơn bị từ chối", func(t *testing.T) {
		v := &Voter{Term: 3, LastTerm: 3, LastIndex: 5}
		if _, ok := v.HandleVote(req("A", 4, 3, 4)); ok {
			t.Error("Log dài 4 ngắn hơn 5, không được bầu")
		}
	})
	t.Run("quá bán trên tổng số node", func(t *testing.T) {
		cases := []struct {
			g, n int
			want bool
		}{{2, 3, true}, {1, 3, false}, {2, 4, false}, {3, 4, true}, {2, 5, false}, {3, 5, true}, {1, 1, true}}
		for _, c := range cases {
			if got := Won(c.g, c.n); got != c.want {
				t.Errorf("Won(%d, %d) muốn %v, nhận %v", c.g, c.n, c.want, got)
			}
		}
	})
}
