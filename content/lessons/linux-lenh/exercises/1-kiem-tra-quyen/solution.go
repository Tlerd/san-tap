package exercise

import "slices"

const (
	Exec  uint32 = 1
	Write uint32 = 2
	Read  uint32 = 4
)

type Node struct {
	Mode         uint32 // ví dụ 0o640
	Owner, Group string
	IsDir        bool
}

type User struct {
	Name   string
	Groups []string
}

func allowed(u User, n Node, want uint32) bool {
	if u.Name == "root" {
		return want != Exec || n.IsDir || n.Mode&0o111 != 0
	}
	shift := 0
	if u.Name == n.Owner {
		shift = 6
	} else if slices.Contains(u.Groups, n.Group) {
		shift = 3
	}
	return n.Mode>>shift&want != 0
}

// Can cho biết u có được làm want trên phần tử cuối của path không.
func Can(u User, path []Node, want uint32) bool {
	if len(path) == 0 {
		return false
	}
	for _, d := range path[:len(path)-1] {
		if !allowed(u, d, Exec) {
			return false
		}
	}
	return allowed(u, path[len(path)-1], want)
}
