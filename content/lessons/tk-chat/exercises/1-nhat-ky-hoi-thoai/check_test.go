package exercise

import (
	"fmt"
	"sync"
	"testing"
)

func seqs(ms []Message) string {
	out := []int{}
	for _, m := range ms {
		out = append(out, m.Seq)
	}
	return fmt.Sprint(out)
}

func filled() *Conversation {
	c := NewConversation()
	c.Send("a", "lan", "1")
	c.Send("b", "minh", "2")
	c.Send("c", "lan", "3")
	c.Send("d", "minh", "4")
	return c
}

func TestConversation(t *testing.T) {
	t.Run("gửi lại cùng mã không tạo tin mới", func(t *testing.T) {
		c := NewConversation()
		c.Send("x1", "lan", "tới trễ")
		again, created := c.Send("x1", "lan", "tới trễ")
		if created || again.Seq != 1 || len(c.Since(0, 10)) != 1 {
			t.Errorf("muốn tin cũ seq 1 và created=false, nhận seq %d created=%v", again.Seq, created)
		}
		other, created := c.Send("x1", "minh", "ok")
		if !created || other.Seq != 2 {
			t.Errorf("người khác trùng mã vẫn là tin mới, nhận seq %d created=%v", other.Seq, created)
		}
	})
	t.Run("đồng bộ chỉ lấy phần thiếu và có giới hạn", func(t *testing.T) {
		c := filled()
		if got := seqs(c.Since(1, 2)); got != "[2 3]" {
			t.Errorf("Since(1, 2) muốn [2 3], nhận %s", got)
		}
		if got := seqs(c.Since(9, 5)); got != "[]" {
			t.Errorf("Since(9, 5) muốn rỗng, nhận %s", got)
		}
		list := c.Since(0, 1)
		list[0].Text = "sửa"
		if c.Since(0, 1)[0].Text != "1" {
			t.Errorf("Since phải trả bản sao, người gọi sửa được cả lịch sử")
		}
	})
	t.Run("mốc đã xem chỉ tăng", func(t *testing.T) {
		c := filled()
		c.MarkRead("lan", 4)
		c.MarkRead("lan", 1)
		if n := c.Unread("lan"); n != 0 {
			t.Errorf("xác nhận cũ đến muộn không được lùi mốc: muốn 0 chưa đọc, nhận %d", n)
		}
	})
	t.Run("chưa đọc không tính tin của mình", func(t *testing.T) {
		c := filled()
		c.MarkRead("lan", 1)
		if n := c.Unread("lan"); n != 2 {
			t.Errorf("sau mốc 1, tin của minh là 2 và 4: muốn 2, nhận %d", n)
		}
		c.MarkRead("minh", 99)
		c.Send("e", "lan", "5")
		if n := c.Unread("minh"); n != 1 {
			t.Errorf("mốc không được vượt tin cuối: muốn 1 chưa đọc, nhận %d", n)
		}
	})
	t.Run("gửi đồng thời không trùng seq", func(t *testing.T) {
		c := NewConversation()
		var wg sync.WaitGroup
		for i := range 200 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				c.Send(fmt.Sprint(i), "lan", "x")
			}()
		}
		wg.Wait()
		for i, m := range c.Since(0, 500) {
			if m.Seq != i+1 {
				t.Fatalf("tin thứ %d có seq %d: cần khóa khi cấp số", i+1, m.Seq)
			}
		}
		if n := len(c.Since(0, 500)); n != 200 {
			t.Errorf("muốn 200 tin, nhận %d", n)
		}
	})
}
