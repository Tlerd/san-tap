package exercise

import "slices"

type Service struct {
	Name          string
	Reads, Writes []string // tên bảng
	Calls         []string // service được gọi đồng bộ
}

func Smells(services []Service, releases [][]string, limit float64) []string {
	writers := map[string]int{}
	for _, s := range services {
		for _, t := range s.Writes {
			writers[t]++
		}
	}
	var out []string
	for t, n := range writers {
		if n > 1 {
			out = append(out, "shared-table:"+t)
		}
	}
	slices.Sort(out)
	return out
}
