package exercise

import "context"

// FirstFree trả sân trống đầu tiên trả lời được.
func FirstFree(ctx context.Context, courts []int, check func(context.Context, int) bool) (int, bool) {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	type answer struct {
		court int
		free  bool
	}
	results := make(chan answer, len(courts))
	for _, c := range courts {
		go func() { results <- answer{c, check(ctx, c)} }()
	}
	for range courts {
		if a := <-results; a.free {
			return a.court, true
		}
	}
	return 0, false
}
