package exercise

import "time"

type Vector map[string]uint64

type Order int

const (
	Equal Order = iota
	Before
	After
	Concurrent
)

type Record struct {
	Note      string
	Deleted   bool
	V         Vector
	UpdatedAt time.Time // giờ của nơi sửa, có thể sai
}

// Bản hiện tại: so tổng các ô.
func Compare(a, b Vector) Order {
	var x, y uint64
	for _, n := range a {
		x += n
	}
	for _, n := range b {
		y += n
	}
	switch {
	case x < y:
		return Before
	case x > y:
		return After
	}
	return Equal
}

// Bản hiện tại: ai có giờ mới hơn thì thắng.
func Sync(local, remote Record) (Record, bool) {
	if remote.UpdatedAt.After(local.UpdatedAt) {
		return remote, false
	}
	return local, false
}
