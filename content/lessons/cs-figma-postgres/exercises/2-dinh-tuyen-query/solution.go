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
	if len(q.Tables) == 0 {
		return nil, ErrUnknownTable
	}
	for _, name := range q.Tables {
		if _, ok := tables[name]; !ok {
			return nil, ErrUnknownTable
		}
	}
	first := tables[q.Tables[0]]
	for _, name := range q.Tables[1:] {
		if tables[name].Colo != first.Colo || !q.JoinOnKey {
			return nil, ErrCrossShardJoin
		}
	}
	if v, ok := q.Filters[first.Key]; ok {
		return []int{shardOf(v, shards)}, nil
	}
	if q.Write || !q.AllowScatter {
		return nil, ErrNoShardKey
	}
	all := make([]int, shards)
	for i := range all {
		all[i] = i
	}
	return all, nil
}
