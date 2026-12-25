package exercise

type Control struct {
	ID   string
	L, I int // điểm khả năng và điểm thiệt hại mà biện pháp trừ đi
}

// Likelihood và Impact theo thang ví dụ 1..3.
type Threat struct {
	ID                 string
	Likelihood, Impact int
	Controls           []Control
}

type Result struct {
	ID            string
	Score, Impact int
}

// Rank trả danh sách mối đe dọa, rủi ro còn lại cao nhất đứng đầu.
func Rank(threats []Threat, on map[string]bool) []Result {
	var out []Result
	for _, t := range threats {
		out = append(out, Result{ID: t.ID, Score: t.Likelihood * t.Impact, Impact: t.Impact})
	}
	return out
}
