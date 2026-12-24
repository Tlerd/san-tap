package exercise

import (
	"sync"
	"testing"
)

func clock(t *int64) func() int64 { return func() int64 { return *t } }

func increasing(t *testing.T, g *Generator, n int, last int64, shard int) int64 {
	t.Helper()
	for i := range n {
		id := g.Next()
		if id <= last {
			t.Fatalf("Lần gọi %d: ID %d không lớn hơn ID trước %d, sẽ trùng hoặc sai thứ tự", i+1, id, last)
		}
		if _, s, _ := Decode(id); s != shard {
			t.Fatalf("Lần gọi %d: muốn shard %d, Decode ra %d. seq tràn sang phần shard?", i+1, shard, s)
		}
		last = id
	}
	return last
}

func TestID(t *testing.T) {
	t.Run("giải mã ra đúng ba phần", func(t *testing.T) {
		now := int64(1000)
		ms, shard, seq := Decode(NewGenerator(37, clock(&now)).Next())
		if ms != 1000 || shard != 37 || seq != 0 {
			t.Errorf("Muốn ms 1000, shard 37, seq 0. Nhận %d, %d, %d", ms, shard, seq)
		}
	})

	t.Run("hai shard cùng mili giây không trùng", func(t *testing.T) {
		now := int64(5)
		a, b := NewGenerator(1, clock(&now)).Next(), NewGenerator(2, clock(&now)).Next()
		if a == b {
			t.Errorf("Hai shard cùng cấp ID %d", a)
		}
	})

	t.Run("sang mili giây mới thì seq về 0", func(t *testing.T) {
		now := int64(10)
		g := NewGenerator(3, clock(&now))
		g.Next()
		g.Next()
		now = 11
		if ms, _, seq := Decode(g.Next()); ms != 11 || seq != 0 {
			t.Errorf("Muốn ms 11, seq 0. Nhận ms %d, seq %d", ms, seq)
		}
	})

	t.Run("5000 ID trong một mili giây", func(t *testing.T) {
		now := int64(20)
		increasing(t, NewGenerator(7, clock(&now)), 5000, -1, 7)
	})

	t.Run("đồng hồ lùi vẫn tăng", func(t *testing.T) {
		now := int64(500)
		g := NewGenerator(9, clock(&now))
		last := increasing(t, g, 3, -1, 9)
		now = 400
		last = increasing(t, g, 3, last, 9)
		now = 500
		increasing(t, g, 3, last, 9)
	})

	t.Run("nhiều goroutine cùng gọi không trùng", func(t *testing.T) {
		now := int64(30)
		g := NewGenerator(4, clock(&now))
		const workers, each = 8, 2000
		ids := make(chan int64, workers*each)
		var wg sync.WaitGroup
		for range workers {
			wg.Go(func() {
				for range each {
					ids <- g.Next()
				}
			})
		}
		wg.Wait()
		close(ids)
		seen := map[int64]bool{}
		for id := range ids {
			if seen[id] {
				t.Fatalf("ID %d được cấp hai lần: khóa mutex quanh last và seq", id)
			}
			seen[id] = true
		}
	})
}
