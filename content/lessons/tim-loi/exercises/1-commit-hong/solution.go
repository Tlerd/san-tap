package exercise

type Verdict int

const (
	Good Verdict = iota
	Bad
	Skip
)

// FirstBad trả các ứng viên cho commit đầu tiên bị lỗi.
func FirstBad(good, bad int, check func(int) Verdict) []int {
	skipped := map[int]bool{}
	for {
		i, ok := pick(good, bad, skipped)
		if !ok {
			break
		}
		switch check(i) {
		case Good:
			good = i
		case Bad:
			bad = i
		case Skip:
			skipped[i] = true
		}
	}
	out := []int{}
	for i := good + 1; i <= bad; i++ {
		out = append(out, i)
	}
	return out
}

// pick chọn commit chưa bị bỏ qua gần giữa khoảng (good, bad) nhất.
func pick(good, bad int, skipped map[int]bool) (int, bool) {
	mid := (good + bad) / 2
	for d := 0; d < bad-good; d++ {
		for _, i := range []int{mid - d, mid + d} {
			if i > good && i < bad && !skipped[i] {
				return i, true
			}
		}
	}
	return 0, false
}
