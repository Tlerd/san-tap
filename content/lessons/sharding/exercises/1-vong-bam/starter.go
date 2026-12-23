package exercise

import (
	"crypto/sha256"
	"encoding/binary"
	"slices"
)

// hashKey trả một số 64 bit ổn định cho chuỗi. Đã viết sẵn.
func hashKey(s string) uint64 {
	sum := sha256.Sum256([]byte(s))
	return binary.BigEndian.Uint64(sum[:8])
}

type Ring struct {
	vnodes int
	nodes  []string
}

func NewRing(vnodes int) *Ring { return &Ring{vnodes: vnodes} }

func (r *Ring) Add(node string) { r.nodes = append(r.nodes, node) }

func (r *Ring) Remove(node string) {
	r.nodes = slices.DeleteFunc(r.nodes, func(n string) bool { return n == node })
}

func (r *Ring) Get(key string) string {
	if len(r.nodes) == 0 {
		return ""
	}
	return r.nodes[hashKey(key)%uint64(len(r.nodes))]
}
