package exercise

import (
	"cmp"
	"crypto/sha256"
	"encoding/binary"
	"fmt"
	"slices"
	"sort"
)

// hashKey trả một số 64 bit ổn định cho chuỗi. Đã viết sẵn.
func hashKey(s string) uint64 {
	sum := sha256.Sum256([]byte(s))
	return binary.BigEndian.Uint64(sum[:8])
}

type point struct {
	hash uint64
	node string
}

type Ring struct {
	vnodes int
	points []point
}

func NewRing(vnodes int) *Ring { return &Ring{vnodes: vnodes} }

func (r *Ring) Add(node string) {
	for i := range r.vnodes {
		r.points = append(r.points, point{hashKey(fmt.Sprintf("%s#%d", node, i)), node})
	}
	slices.SortFunc(r.points, func(a, b point) int { return cmp.Compare(a.hash, b.hash) })
}

func (r *Ring) Remove(node string) {
	r.points = slices.DeleteFunc(r.points, func(p point) bool { return p.node == node })
}

func (r *Ring) Get(key string) string {
	if len(r.points) == 0 {
		return ""
	}
	h := hashKey(key)
	i := sort.Search(len(r.points), func(i int) bool { return r.points[i].hash >= h })
	return r.points[i%len(r.points)].node
}
