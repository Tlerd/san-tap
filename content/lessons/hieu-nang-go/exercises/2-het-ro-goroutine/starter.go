package exercise

import "context"

// FirstFree trả sân trống đầu tiên trả lời được.
func FirstFree(ctx context.Context, courts []int, check func(context.Context, int) bool) (int, bool) {
	found := make(chan int)
	for _, c := range courts {
		go func() {
			if check(ctx, c) {
				found <- c
			}
		}()
	}
	return <-found, true
}
