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
	if db, ok := r.Override[venueID]; ok {
		return db
	}
	return r.Buckets[bucketOf(venueID, len(r.Buckets))]
}

func (r *Router) ByCode(code string) (db string, ok bool) {
	venueID, ok := r.Codes[code]
	if !ok {
		return "", false
	}
	return r.DB(venueID), true
}

func PlanAdd(buckets []string, newDB string) []Move {
	count := map[string]int{}
	for _, db := range buckets {
		if db == newDB {
			return nil
		}
		count[db]++
	}
	need := len(buckets) / (len(count) + 1)
	owner := append([]string(nil), buckets...)
	var moves []Move
	for range need {
		biggest := ""
		for db, n := range count {
			if biggest == "" || n > count[biggest] || (n == count[biggest] && db < biggest) {
				biggest = db
			}
		}
		for i := len(owner) - 1; i >= 0; i-- {
			if owner[i] == biggest {
				owner[i] = newDB
				count[biggest]--
				moves = append(moves, Move{i, biggest, newDB})
				break
			}
		}
	}
	return moves
}
