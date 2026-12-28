package exercise

type Proposal struct {
	Tech, Problem string
	CurrentCanDo  bool
}

// Review trả một phán quyết cho mỗi đề xuất, theo thứ tự.
func Review(running []string, proposals []Proposal, tokens int) []string {
	out := make([]string, len(proposals))
	for i := range proposals {
		out[i] = "duyệt" // TODO
	}
	return out
}
