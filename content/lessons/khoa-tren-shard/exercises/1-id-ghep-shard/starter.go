package exercise

import "sync"

type Generator struct {
	mu    sync.Mutex
	shard int64
	now   func() int64
	last  int64
	seq   int64
}

func NewGenerator(shard int, now func() int64) *Generator {
	return &Generator{shard: int64(shard), now: now}
}

func (g *Generator) Next() int64 {
	g.seq++
	return g.now()<<22 | g.shard<<12 | g.seq
}

func Decode(id int64) (ms int64, shard, seq int) {
	return 0, 0, 0
}
