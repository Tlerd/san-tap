package exercise

import (
	"sync"
	"testing"
)

func claim(t *testing.T, q *Queue, worker string, want int) {
	t.Helper()
	id, ok := q.Claim(worker)
	if !ok || id != want {
		t.Errorf("Claim(%q): muốn việc %d, nhận %d (ok=%v)", worker, want, id, ok)
	}
}

func TestQueue(t *testing.T) {
	t.Run("worker thứ hai bỏ qua việc đang bị giữ", func(t *testing.T) {
		q := New(7, 8)
		claim(t, q, "a", 7)
		claim(t, q, "b", 8)
		if id, ok := q.Claim("c"); ok {
			t.Errorf("Cả hai việc đang bị giữ: muốn không có việc, nhận %d", id)
		}
	})
	t.Run("rollback đưa việc về đúng vị trí cũ", func(t *testing.T) {
		q := New(1, 2, 3)
		claim(t, q, "a", 1)
		claim(t, q, "b", 2)
		if !q.Rollback("a", 1) {
			t.Error("Người giữ việc 1 rollback: muốn true")
		}
		claim(t, q, "c", 1)
	})
	t.Run("commit xong thì việc biến mất", func(t *testing.T) {
		q := New(1)
		claim(t, q, "a", 1)
		if !q.Commit("a", 1) {
			t.Error("Người giữ việc commit: muốn true")
		}
		if id, ok := q.Claim("b"); ok {
			t.Errorf("Việc đã xong không được phát lại, nhận %d", id)
		}
		if q.Commit("a", 1) {
			t.Error("Commit lần hai: muốn false")
		}
	})
	t.Run("người không giữ thì không commit hay rollback được", func(t *testing.T) {
		q := New(1)
		claim(t, q, "a", 1)
		if q.Commit("b", 1) || q.Rollback("b", 1) {
			t.Error("b không giữ việc 1: Commit và Rollback phải trả false")
		}
		if id, ok := q.Claim("c"); ok {
			t.Errorf("a vẫn đang giữ, c không được nhận %d", id)
		}
	})
	t.Run("100 worker cùng giành, mỗi việc đúng một người", func(t *testing.T) {
		for range 20 {
			ids := make([]int, 50)
			for i := range ids {
				ids[i] = i + 1
			}
			q := New(ids...)
			got := make(chan int, 100)
			var wg sync.WaitGroup
			for range 100 {
				wg.Add(1)
				go func() {
					defer wg.Done()
					if id, ok := q.Claim("w"); ok {
						got <- id
					}
				}()
			}
			wg.Wait()
			close(got)
			seen := map[int]bool{}
			for id := range got {
				if seen[id] {
					t.Fatalf("Việc %d được phát cho hai worker", id)
				}
				seen[id] = true
			}
			if len(seen) != 50 {
				t.Fatalf("Muốn phát đủ 50 việc, nhận %d", len(seen))
			}
		}
	})
}
