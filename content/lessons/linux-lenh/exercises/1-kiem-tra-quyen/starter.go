package exercise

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

// Can cho biết u có được làm want trên phần tử cuối của path không.
func Can(u User, path []Node, want uint32) bool {
	return false
}
