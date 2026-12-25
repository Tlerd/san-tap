package exercise

import (
	"hash/fnv"
	"slices"
)

type Flag struct {
	Name    string
	Percent uint32 // 0 tới 100
	Expires string // hạn gỡ, 2006-01-02
}

func Enabled(f Flag, userID string) bool {
	h := fnv.New32a()
	h.Write([]byte(f.Name + ":" + userID))
	return h.Sum32()%100 < f.Percent
}

func Overdue(flags []Flag, today string) []string {
	var out []string
	for _, f := range flags {
		if f.Expires == "" || today > f.Expires {
			out = append(out, f.Name)
		}
	}
	slices.Sort(out)
	return out
}
