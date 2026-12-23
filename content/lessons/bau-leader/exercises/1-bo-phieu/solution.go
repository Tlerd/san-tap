package exercise

type Voter struct {
	Term      uint64
	VotedFor  string // "" nghĩa là chưa bầu trong term này
	LastTerm  uint64 // term của mục cuối trong log
	LastIndex int    // độ dài log
}

type VoteReq struct {
	Candidate string
	Term      uint64
	LastTerm  uint64
	LastIndex int
}

func (v *Voter) HandleVote(r VoteReq) (term uint64, granted bool) {
	if r.Term < v.Term {
		return v.Term, false
	}
	if r.Term > v.Term {
		v.Term = r.Term
		v.VotedFor = ""
	}
	upToDate := r.LastTerm > v.LastTerm || (r.LastTerm == v.LastTerm && r.LastIndex >= v.LastIndex)
	if !upToDate || (v.VotedFor != "" && v.VotedFor != r.Candidate) {
		return v.Term, false
	}
	v.VotedFor = r.Candidate
	return v.Term, true
}

func Won(grants, clusterSize int) bool {
	return grants*2 > clusterSize
}
