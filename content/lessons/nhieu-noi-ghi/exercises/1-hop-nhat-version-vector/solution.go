package exercise

import (
	"maps"
	"time"
)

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

func Compare(a, b Vector) Order {
	aMore, bMore := false, false
	for k, n := range a {
		aMore = aMore || n > b[k]
	}
	for k, n := range b {
		bMore = bMore || n > a[k]
	}
	switch {
	case aMore && bMore:
		return Concurrent
	case aMore:
		return After
	case bMore:
		return Before
	}
	return Equal
}

func Sync(local, remote Record) (Record, bool) {
	switch Compare(local.V, remote.V) {
	case Before:
		return remote, false
	case Concurrent:
		if local.Note != remote.Note || local.Deleted != remote.Deleted {
			return local, true
		}
		v := maps.Clone(local.V)
		for k, n := range remote.V {
			v[k] = max(v[k], n)
		}
		local.V = v
	}
	return local, false
}
