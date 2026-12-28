package exercise

import (
	"errors"
	"hash/fnv"
)

var (
	ErrUnknownTable   = errors.New("bảng chưa khai báo")
	ErrCrossShardJoin = errors.New("JOIN xuyên shard không được hỗ trợ")
	ErrNoShardKey     = errors.New("thiếu shard key")
)

type Table struct {
	Colo string
	Key  string // tên cột shard key
}

type Query struct {
	Tables       []string
	Filters      map[string]string // cột = giá trị
	JoinOnKey    bool
	Write        bool
	AllowScatter bool
}

func shardOf(value string, shards int) int {
	h := fnv.New32a()
	h.Write([]byte(value))
	return int(h.Sum32() % uint32(shards))
}

func Plan(q Query, tables map[string]Table, shards int) ([]int, error) {
	// Đang lấy giá trị đầu tiên gặp được, bất kể là cột gì.
	for _, v := range q.Filters {
		return []int{shardOf(v, shards)}, nil
	}
	return []int{0}, nil
}
