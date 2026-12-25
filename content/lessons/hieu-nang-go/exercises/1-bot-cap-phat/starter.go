package exercise

import "fmt"

type Line struct{ Court, Hour, Price int }

// Report in mỗi lượt đặt một dòng.
func Report(lines []Line) string {
	out := ""
	for _, l := range lines {
		out += fmt.Sprintf("san %d luc %dh gia %d\n", l.Court, l.Hour, l.Price)
	}
	return out
}
