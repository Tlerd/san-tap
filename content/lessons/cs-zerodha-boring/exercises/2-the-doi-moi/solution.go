package exercise

import "strings"

type Proposal struct {
	Tech, Problem string
	CurrentCanDo  bool
}

// Review trả một phán quyết cho mỗi đề xuất, theo thứ tự.
func Review(running []string, proposals []Proposal, tokens int) []string {
	have := map[string]bool{}
	for _, t := range running {
		have[strings.ToLower(t)] = true
	}
	out := make([]string, len(proposals))
	for i, p := range proposals {
		name := strings.ToLower(p.Tech)
		switch {
		case have[name]:
			out[i] = "đã có"
		case strings.TrimSpace(p.Problem) == "":
			out[i] = "thiếu bài toán"
		case p.CurrentCanDo:
			out[i] = "dùng cái đang có"
		case tokens <= 0:
			out[i] = "hết thẻ"
		default:
			out[i] = "duyệt"
			tokens--
			have[name] = true
		}
	}
	return out
}
