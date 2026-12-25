package exercise

import "slices"

type Op struct {
	Start, End int
	Write      bool
	Value      int
}

func Linearizable(ops []Op, initial int) bool {
	if len(ops) == 0 {
		return true
	}
next:
	for i, o := range ops {
		for _, other := range ops {
			if other.End < o.Start {
				continue next
			}
		}
		value := initial
		if o.Write {
			value = o.Value
		} else if o.Value != initial {
			continue
		}
		if Linearizable(slices.Delete(slices.Clone(ops), i, i+1), value) {
			return true
		}
	}
	return false
}
