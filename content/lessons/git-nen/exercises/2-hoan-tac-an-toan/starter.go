package exercise

type Commit struct {
	ID     string
	Pushed bool
}

// Plan đề xuất lệnh để bỏ n commit cuối.
func Plan(history []Commit, n int, dirty bool) []string {
	// Bản này nguy hiểm: mất việc dở, và đòi force push nếu commit đã đẩy.
	return []string{"git reset --hard HEAD~1"}
}
