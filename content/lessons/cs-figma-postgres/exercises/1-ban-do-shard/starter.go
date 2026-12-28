package exercise

import (
	"errors"
	"hash/fnv"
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
	// Chưa kiểm tra gì.
	return &Topology{logical: logical, ranges: ranges}, nil
}

func (t *Topology) Route(key string) string {
	return t.ranges[int(hashKey(key))%len(t.ranges)].DB
}

func (t *Topology) Split(db, newDB string) (*Topology, error) {
	return t, nil
}
