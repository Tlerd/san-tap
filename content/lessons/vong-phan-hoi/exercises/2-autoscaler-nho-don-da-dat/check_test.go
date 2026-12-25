package exercise

import "testing"

// plant mô phỏng cụm máy: đơn đặt tới sau delay phút.
func plant(c *Controller, loads []float64, ready, delay int) (history []int, peak int) {
	orders := make([]int, len(loads)+delay+1)
	pending := 0
	for t, load := range loads {
		ready += orders[t]
		pending -= orders[t]
		d := c.Decide(load, ready, pending)
		if d > 0 {
			orders[t+delay] += d
			pending += d
		} else {
			ready += d
		}
		history = append(history, ready)
		peak = max(peak, ready)
	}
	return history, peak
}

func flat(load float64, n int) []float64 {
	out := make([]float64, n)
	for i := range out {
		out[i] = load
	}
	return out
}

func TestScale(t *testing.T) {
	newC := func() *Controller { return &Controller{PerMachine: 100, Min: 2, Window: 5} }

	t.Run("tải tăng vọt thì đặt đủ một lần", func(t *testing.T) {
		h, peak := plant(newC(), flat(1200, 30), 4, 4)
		if peak != 12 || h[len(h)-1] != 12 {
			t.Errorf("Cần 12 máy: muốn đỉnh 12 và giữ 12, nhận đỉnh %d, cuối %d. Phải tính cả máy đang trên đường", peak, h[len(h)-1])
		}
	})
	t.Run("đặt ngay ở phút đầu tiên", func(t *testing.T) {
		if got := newC().Decide(900, 4, 0); got != 5 {
			t.Errorf("Thiếu 5 máy thì đặt ngay, không chờ đủ cửa sổ: nhận %d", got)
		}
	})
	t.Run("một phút tụt tải không làm mất máy", func(t *testing.T) {
		loads := append(flat(1000, 8), 300)
		loads = append(loads, flat(1000, 8)...)
		h, _ := plant(newC(), loads, 10, 4)
		for i, n := range h {
			if n != 10 {
				t.Fatalf("Phút %d còn %d máy. Một lần tụt không đủ để giảm: lấy mức lớn nhất trong cửa sổ", i, n)
			}
		}
	})
	t.Run("tải thấp đủ lâu thì giảm", func(t *testing.T) {
		loads := append(flat(1000, 6), flat(300, 10)...)
		h, _ := plant(newC(), loads, 10, 4)
		if h[len(h)-1] != 3 || h[8] != 10 {
			t.Errorf("Muốn giữ 10 ở phút 8 và về 3 ở cuối, nhận %v", h)
		}
	})
	t.Run("không xuống dưới mức tối thiểu", func(t *testing.T) {
		h, _ := plant(newC(), flat(0, 12), 6, 4)
		if h[len(h)-1] != 2 || h[0] != 6 {
			t.Errorf("Muốn giữ 6 lúc đầu rồi về Min 2, nhận %v", h)
		}
	})
}
