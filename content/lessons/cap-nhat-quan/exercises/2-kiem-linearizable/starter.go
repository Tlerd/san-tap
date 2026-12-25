package exercise

type Op struct {
	Start, End int
	Write      bool
	Value      int
}

// Bản này xét từng lệnh đọc riêng lẻ. Như vậy chưa đủ.
func Linearizable(ops []Op, initial int) bool {
	for _, r := range ops {
		if r.Write {
			continue
		}
		ok := r.Value == initial
		for _, w := range ops {
			if w.Write && w.Value == r.Value && w.Start < r.End {
				ok = true
			}
		}
		if !ok {
			return false
		}
	}
	return true
}
