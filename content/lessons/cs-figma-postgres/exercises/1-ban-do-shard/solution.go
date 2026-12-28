package exercise

import (
	"cmp"
	"errors"
	"hash/fnv"
	"slices"
)

var ErrBadTopology = errors.New("bản đồ shard không hợp lệ")

type Range struct {
	From, To int // nửa mở: From <= shard < To
	DB       string
}

type Topology struct {
	logical int
	ranges  []Range
}

func hashKey(key string) uint32 {
	h := fnv.New32a()
	h.Write([]byte(key))
	return h.Sum32()
}

func New(logical int, ranges []Range) (*Topology, error) {
	rs := slices.Clone(ranges)
	slices.SortFunc(rs, func(a, b Range) int { return cmp.Compare(a.From, b.From) })
	next := 0
	for _, r := range rs {
		if r.From != next || r.To <= r.From {
			return nil, ErrBadTopology
		}
		next = r.To
	}
	if logical <= 0 || next != logical {
		return nil, ErrBadTopology
	}
	return &Topology{logical: logical, ranges: rs}, nil
}

func (t *Topology) Route(key string) string {
	shard := int(hashKey(key) % uint32(t.logical))
	for _, r := range t.ranges {
		if shard >= r.From && shard < r.To {
			return r.DB
		}
	}
	return ""
}

func (t *Topology) Split(db, newDB string) (*Topology, error) {
	rs := slices.Clone(t.ranges)
	i := slices.IndexFunc(rs, func(r Range) bool { return r.DB == db })
	exists := slices.ContainsFunc(rs, func(r Range) bool { return r.DB == newDB })
	if i < 0 || exists || rs[i].To-rs[i].From < 2 {
		return nil, ErrBadTopology
	}
	old := rs[i]
	mid := old.From + (old.To-old.From+1)/2
	rs[i].To = mid
	rs = append(rs, Range{mid, old.To, newDB})
	return New(t.logical, rs)
}
