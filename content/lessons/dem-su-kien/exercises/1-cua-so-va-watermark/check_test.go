package exercise

import "testing"

const h19, h20 = 19 * 3600, 20 * 3600

func expect(t *testing.T, c *Counter, start, count, late int, closed bool) {
	t.Helper()
	n, l, cl := c.Window(start)
	if n != count || l != late || cl != closed {
		t.Errorf("giờ %d: muốn count=%d late=%d closed=%v, nhận count=%d late=%d closed=%v", start/3600, count, late, closed, n, l, cl)
	}
}

func feed(c *Counter, ats ...int) {
	for i, at := range ats {
		c.Add(Event{ID: string(rune('a' + i)), At: at})
	}
}

func TestCounter(t *testing.T) {
	t.Run("sự kiện giờ cũ tới trong độ chờ vẫn vào số chính", func(t *testing.T) {
		c := NewCounter(600)
		feed(c, h19+60, h20+120, h20-30)
		expect(t, c, h19, 2, 0, false)
	})
	t.Run("watermark chạm giây kết thúc là chốt", func(t *testing.T) {
		c := NewCounter(600)
		feed(c, h19+60, h20+600)
		expect(t, c, h19, 1, 0, true)
		expect(t, c, h20, 1, 0, false)
	})
	t.Run("sự kiện muộn thành điều chỉnh, số đã chốt giữ nguyên", func(t *testing.T) {
		c := NewCounter(600)
		feed(c, h19+60, h20+900, h19+90, h19+100)
		expect(t, c, h19, 1, 2, true)
	})
	t.Run("sự kiện cũ không kéo watermark lùi", func(t *testing.T) {
		c := NewCounter(0)
		feed(c, h20+10, h19+10, h19+20)
		expect(t, c, h19, 0, 2, true)
	})
	t.Run("gửi lặp chỉ tính một lần", func(t *testing.T) {
		c := NewCounter(600)
		e := Event{ID: "bk-1", At: h19 + 5}
		c.Add(e)
		c.Add(e)
		expect(t, c, h19, 1, 0, false)
	})
	t.Run("đúng 20 giờ thuộc cửa sổ 20 giờ", func(t *testing.T) {
		c := NewCounter(600)
		feed(c, h20)
		expect(t, c, h20, 1, 0, false)
		expect(t, c, h19, 0, 0, false)
	})
}
