package exercise

import (
	"crypto/sha256"
	"encoding/binary"
	"strconv"
)

// bucketOf đã viết sẵn. Hàm băm này không bao giờ được đổi sau khi có dữ liệu.
func bucketOf(venueID, n int) int {
	sum := sha256.Sum256([]byte(strconv.Itoa(venueID)))
	return int(binary.BigEndian.Uint64(sum[:8]) % uint64(n))
}

type Router struct {
	Buckets  []string
	Override map[int]string
	Codes    map[string]int
}

type Move struct {
	Bucket   int
	From, To string
}

func (r *Router) DB(venueID int) string {
	return r.Buckets[bucketOf(venueID, len(r.Buckets))]
}

func (r *Router) ByCode(code string) (db string, ok bool) {
	return r.DB(r.Codes[code]), true
}

func PlanAdd(buckets []string, newDB string) []Move {
	var moves []Move
	for i, db := range buckets {
		if i%5 != 0 {
			moves = append(moves, Move{i, db, newDB})
		}
	}
	return moves
}
