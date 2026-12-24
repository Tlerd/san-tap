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
	return &Generator{shard: int64(shard), now: now, last: -1}
}

func (g *Generator) Next() int64 {
	g.mu.Lock()
	defer g.mu.Unlock()
	if t := g.now(); t > g.last {
		g.last, g.seq = t, 0
	} else {
		g.seq++
		if g.seq > 4095 {
			g.last++
			g.seq = 0
		}
	}
	return g.last<<22 | g.shard<<12 | g.seq
}

func Decode(id int64) (ms int64, shard, seq int) {
	return id >> 22, int(id >> 12 & 1023), int(id & 4095)
}
