package exercise

import (
	"math"
	"testing"
)

var three = Config{Capacity: 100, Retries: 3, Budget: -1}

func TestLoop(t *testing.T) {
	t.Run("bắt đầu khỏe thì tải 80 đứng yên", func(t *testing.T) {
		if got := Settle(three, 80, 80); math.Abs(got-80) > 0.5 {
			t.Errorf("Không quá tải thì không có retry: muốn 80, nhận %.1f", got)
		}
	})
	t.Run("sau cú hích, tải 80 bị kẹt", func(t *testing.T) {
		if got := Settle(three, 80, 1000); math.Abs(got-252) > 3 {
			t.Errorf("Cùng tải 80 nhưng xuất phát từ quá tải: muốn kẹt quanh 252, nhận %.1f. Tỉ lệ lỗi phải tính từ tải của bước trước", got)
		}
	})
	t.Run("sau cú hích, tải 60 tự về", func(t *testing.T) {
		if got := Settle(three, 60, 1000); math.Abs(got-60) > 0.5 {
			t.Errorf("Tải 60 với 3 retry phải tự hồi: muốn 60, nhận %.1f", got)
		}
	})
	t.Run("sức chứa ẩn thấp hơn sức chứa thật", func(t *testing.T) {
		if got := HiddenCapacity(three); got < 70 || got > 72 {
			t.Errorf("3 retry, sức chứa 100: muốn khoảng 71, nhận %d", got)
		}
	})
	t.Run("càng nhiều retry càng thấp", func(t *testing.T) {
		five := HiddenCapacity(Config{Capacity: 100, Retries: 5, Budget: -1})
		none := HiddenCapacity(Config{Capacity: 100, Retries: 0, Budget: -1})
		if none != 100 || five < 59 || five > 61 {
			t.Errorf("Không retry muốn 100, 5 retry muốn khoảng 60. Nhận %d và %d", none, five)
		}
	})
	t.Run("retry budget nâng sức chứa ẩn", func(t *testing.T) {
		got := HiddenCapacity(Config{Capacity: 100, Retries: 3, Budget: 0.1})
		if got < 93 || got > 96 {
			t.Errorf("Budget 10%% phải nâng sức chứa ẩn lên khoảng 95, nhận %d", got)
		}
	})
}
