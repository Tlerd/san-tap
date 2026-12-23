package exercise

import "sync"

// CheckAll hỏi các sân song song, tối đa workers lần cùng lúc.
func CheckAll(courts []int, workers int, ask func(courtID int) bool) []bool {
	results := make([]bool, len(courts))
	slots := make(chan struct{}, workers)
	var wg sync.WaitGroup
	for i, c := range courts {
		slots <- struct{}{}
		wg.Add(1)
		go func() {
			defer wg.Done()
			defer func() { <-slots }()
			results[i] = ask(c)
		}()
	}
	wg.Wait()
	return results
}
