package exercise

import (
	"strconv"
	"strings"
)

type Line struct{ Court, Hour, Price int }

// Report in mỗi lượt đặt một dòng.
func Report(lines []Line) string {
	var b strings.Builder
	b.Grow(len(lines) * 48)
	var tmp [20]byte
	num := func(x int) { b.Write(strconv.AppendInt(tmp[:0], int64(x), 10)) }
	for _, l := range lines {
		b.WriteString("san ")
		num(l.Court)
		b.WriteString(" luc ")
		num(l.Hour)
		b.WriteString("h gia ")
		num(l.Price)
		b.WriteByte('\n')
	}
	return b.String()
}
