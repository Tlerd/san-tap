package exercise

type Verdict int

const (
	Good Verdict = iota
	Bad
	Skip
)

// FirstBad trả các ứng viên cho commit đầu tiên bị lỗi.
func FirstBad(good, bad int, check func(int) Verdict) []int {
	for i := good + 1; i < bad; i++ {
		if check(i) == Bad {
			return []int{i}
		}
	}
	return []int{bad}
}
