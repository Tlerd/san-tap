package exercise

// CheckAll hỏi từng sân và trả kết quả theo đúng thứ tự.
// Hiện nó hỏi lần lượt nên rất chậm.
func CheckAll(courts []int, workers int, ask func(courtID int) bool) []bool {
	var results []bool
	for _, c := range courts {
		results = append(results, ask(c))
	}
	return results
}
