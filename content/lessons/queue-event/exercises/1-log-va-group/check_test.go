package exercise

import (
	"fmt"
	"testing"
)

func TestBroker(t *testing.T) {
	t.Run("cùng key vào cùng partition và giữ thứ tự", func(t *testing.T) {
		b := NewBroker(4)
		p0, o0 := b.Publish(Event{"don-42", "đã đặt"})
		for i := range 20 {
			b.Publish(Event{fmt.Sprintf("don-%d", i+100), "đã đặt"})
		}
		p1, o1 := b.Publish(Event{"don-42", "đã hủy"})
		if p0 != p1 || o1 <= o0 {
			t.Fatalf("Hai sự kiện của don-42 phải cùng partition, offset tăng: nhận P%d/%d rồi P%d/%d", p0, o0, p1, o1)
		}
	})
	t.Run("nhiều key được rải ra nhiều partition", func(t *testing.T) {
		b := NewBroker(4)
		used := map[int]bool{}
		for i := range 100 {
			p, _ := b.Publish(Event{fmt.Sprintf("don-%d", i), ""})
			used[p] = true
		}
		if len(used) < 3 {
			t.Fatalf("100 key khác nhau chỉ dùng %d trên 4 partition. Hãy băm key", len(used))
		}
	})
	t.Run("hai group đều nhận đủ mọi tin", func(t *testing.T) {
		b := NewBroker(1)
		b.Publish(Event{"a", "1"})
		b.Publish(Event{"a", "2"})
		for _, group := range []string{"thong-bao", "thong-ke"} {
			got := ""
			for range 5 {
				e, off, ok := b.Fetch(group, 0)
				if !ok {
					break
				}
				got += e.Value
				b.Commit(group, 0, off)
			}
			if got != "12" {
				t.Fatalf("Group %s phải đọc được \"12\", nhận %q. Đọc không được làm mất tin của group khác", group, got)
			}
		}
	})
	t.Run("chưa commit thì được giao lại, commit muộn không kéo lùi", func(t *testing.T) {
		b := NewBroker(1)
		for _, v := range []string{"1", "2", "3"} {
			b.Publish(Event{"a", v})
		}
		b.Fetch("g", 0)
		if e, _, _ := b.Fetch("g", 0); e.Value != "1" {
			t.Fatalf("Chưa commit mà Fetch lại nhận %q, muốn \"1\"", e.Value)
		}
		b.Commit("g", 0, 1)
		b.Commit("g", 0, 0)
		if e, off, ok := b.Fetch("g", 0); !ok || e.Value != "3" || off != 2 {
			t.Fatalf("Sau khi commit offset 1 rồi một commit cũ offset 0, muốn đọc \"3\" ở offset 2, nhận %q ở %d", e.Value, off)
		}
	})
	t.Run("lag theo từng partition và từng group", func(t *testing.T) {
		b := NewBroker(3)
		var p int
		for range 5 {
			p, _ = b.Publish(Event{"a", ""})
		}
		b.Commit("g", p, 1)
		lag := b.Lag("g")
		for i, n := range lag {
			want := 0
			if i == p {
				want = 3
			}
			if n != want {
				t.Fatalf("5 tin vào P%d, commit offset 1: muốn lag 3 ở P%d và 0 chỗ khác, nhận %v", p, p, lag)
			}
		}
		if other := b.Lag("h")[p]; other != 5 {
			t.Fatalf("Group khác chưa đọc gì phải có lag 5, nhận %d", other)
		}
	})
	t.Run("mỗi partition đúng một consumer, chia đều", func(t *testing.T) {
		for _, consumers := range [][]string{{"c1", "c2", "c3"}, {"c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8"}} {
			got := Assign(consumers, 6)
			seen := map[int]int{}
			lo, hi := 99, 0
			for _, c := range consumers {
				for _, p := range got[c] {
					seen[p]++
				}
				lo, hi = min(lo, len(got[c])), max(hi, len(got[c]))
			}
			for p := range 6 {
				if seen[p] != 1 {
					t.Fatalf("%d consumer: partition %d được giao %d lần, muốn đúng 1", len(consumers), p, seen[p])
				}
			}
			if hi-lo > 1 {
				t.Fatalf("%d consumer: chia lệch, ít nhất %d nhiều nhất %d", len(consumers), lo, hi)
			}
		}
	})
}
