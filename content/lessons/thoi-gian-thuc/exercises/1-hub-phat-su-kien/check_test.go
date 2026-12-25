package exercise

import (
	"fmt"
	"testing"
	"time"
)

// drain đọc các tin đang có sẵn, không chờ.
func drain(ch <-chan Event) (ids []int, closed bool) {
	for {
		select {
		case e, ok := <-ch:
			if !ok {
				return ids, true
			}
			ids = append(ids, e.ID)
		default:
			return ids, false
		}
	}
}

func publish(h *Hub, n int) {
	for range n {
		h.Publish("x")
	}
}

func TestHub(t *testing.T) {
	t.Run("khách mới chỉ nhận tin mới", func(t *testing.T) {
		h := NewHub(10, 4)
		publish(h, 2)
		ch, gap, cancel := h.Subscribe(0)
		defer cancel()
		publish(h, 1)
		if ids, _ := drain(ch); gap || fmt.Sprint(ids) != "[3]" {
			t.Errorf("muốn [3] và không có khoảng hở, nhận %v gap=%v", ids, gap)
		}
	})
	t.Run("nối lại được phát bù đúng thứ tự, kể cả nhiều hơn buffer", func(t *testing.T) {
		h := NewHub(10, 1)
		publish(h, 6)
		ch, gap, cancel := h.Subscribe(2)
		defer cancel()
		publish(h, 1)
		if ids, _ := drain(ch); gap || fmt.Sprint(ids) != "[3 4 5 6 7]" {
			t.Errorf("muốn [3 4 5 6 7], nhận %v gap=%v", ids, gap)
		}
	})
	t.Run("tin đã mất thì báo khoảng hở", func(t *testing.T) {
		h := NewHub(3, 4)
		publish(h, 8)
		ch, gap, cancel := h.Subscribe(4)
		defer cancel()
		if ids, _ := drain(ch); !gap || len(ids) != 0 {
			t.Errorf("còn giữ 6..8 mà khách ở 4: muốn gap=true và không phát gì, nhận %v gap=%v", ids, gap)
		}
		_, gap2, cancel2 := h.Subscribe(5)
		defer cancel2()
		if gap2 {
			t.Errorf("khách ở 5, còn đủ 6..8: không được báo khoảng hở")
		}
	})
	t.Run("người nghe chậm bị gỡ, người khác vẫn nhận", func(t *testing.T) {
		h := NewHub(10, 2)
		slow, _, cancelSlow := h.Subscribe(0)
		fast, _, cancelFast := h.Subscribe(0)
		defer cancelFast()
		done := make(chan []int)
		go func() {
			var got []int
			for range 4 {
				h.Publish("x")
				ids, _ := drain(fast)
				got = append(got, ids...)
			}
			done <- got
		}()
		select {
		case got := <-done:
			if fmt.Sprint(got) != "[1 2 3 4]" {
				t.Errorf("người nghe nhanh muốn đủ [1 2 3 4], nhận %v", got)
			}
		case <-time.After(time.Second):
			t.Fatal("Publish bị kẹt vì người nghe chậm: phải gửi không chờ")
		}
		if ids, closed := drain(slow); !closed || fmt.Sprint(ids) != "[1 2]" {
			t.Errorf("người nghe chậm muốn nhận [1 2] rồi bị đóng, nhận %v closed=%v", ids, closed)
		}
		cancelSlow()
	})
	t.Run("cancel đóng channel và gọi hai lần không sao", func(t *testing.T) {
		h := NewHub(10, 2)
		ch, _, cancel := h.Subscribe(0)
		cancel()
		cancel()
		publish(h, 1)
		if ids, closed := drain(ch); !closed || len(ids) != 0 {
			t.Errorf("sau cancel muốn channel đóng và rỗng, nhận %v closed=%v", ids, closed)
		}
	})
}
