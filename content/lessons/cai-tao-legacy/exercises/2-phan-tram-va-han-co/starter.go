package exercise

import "math/rand/v2"

type Flag struct {
	Name    string
	Percent uint32 // 0 tới 100
	Expires string // hạn gỡ, 2006-01-02
}

func Enabled(f Flag, userID string) bool {
	return rand.Uint32N(100) < f.Percent
}

func Overdue(flags []Flag, today string) []string {
	var out []string
	for _, f := range flags {
		if today > f.Expires && f.Expires != "" {
			out = append(out, f.Name)
		}
	}
	return out
}
