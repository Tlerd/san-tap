package exercise

import (
	"slices"
	"sync"
	"testing"
	"time"
)

type probe struct {
	mu                  sync.Mutex
	active, max, called int
}

// ask: sân số chẵn còn trống. Sân đầu danh sách trả lời chậm nhất.
func (p *probe) ask(id int) bool {
	p.mu.Lock()
	p.active++
	p.max = max(p.max, p.active)
	p.mu.Unlock()
	time.Sleep(time.Duration(40-id*3) * time.Millisecond)
	p.mu.Lock()
	p.active--
	p.called++
	p.mu.Unlock()
	return id%2 == 0
}

func TestCheckAll(t *testing.T) {
	courts := []int{1, 2, 3, 4, 5, 6, 7, 8}
	want := []bool{false, true, false, true, false, true, false, true}
	t.Run("kết quả đúng thứ tự sân dù trả lời xong lộn xộn", func(t *testing.T) {
		p := &probe{}
		if got := CheckAll(courts, 4, p.ask); !slices.Equal(got, want) {
			t.Errorf("Muốn %v, nhận %v. Ghi vào results[i], đừng append theo thứ tự xong", want, got)
		}
	})
	t.Run("chạy song song và dùng đủ 4 chỗ", func(t *testing.T) {
		p := &probe{}
		CheckAll(courts, 4, p.ask)
		p.mu.Lock()
		defer p.mu.Unlock()
		if p.max < 4 {
			t.Errorf("Muốn có lúc 4 lần hỏi chạy cùng lúc, nhiều nhất chỉ thấy %d", p.max)
		}
	})
	t.Run("không bao giờ vượt giới hạn 3", func(t *testing.T) {
		p := &probe{}
		CheckAll(courts, 3, p.ask)
		p.mu.Lock()
		defer p.mu.Unlock()
		if p.max > 3 {
			t.Errorf("Giới hạn là 3 mà có lúc %d lần hỏi cùng chạy. Lấy vé trước khi mở goroutine", p.max)
		}
	})
	t.Run("trả về khi mọi lần hỏi đã xong", func(t *testing.T) {
		p := &probe{}
		CheckAll(courts, 8, p.ask)
		p.mu.Lock()
		defer p.mu.Unlock()
		if p.called != len(courts) {
			t.Errorf("Hàm trả về khi mới xong %d trên %d lần hỏi. Thiếu wg.Wait()?", p.called, len(courts))
		}
	})
	t.Run("không có sân nào", func(t *testing.T) {
		if got := CheckAll(nil, 2, (&probe{}).ask); len(got) != 0 {
			t.Errorf("Muốn kết quả rỗng, nhận %v", got)
		}
	})
}
