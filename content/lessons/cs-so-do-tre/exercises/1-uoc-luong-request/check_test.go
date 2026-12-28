package exercise

import (
	"testing"
	"time"
)

func want(t *testing.T, ops []Op, total time.Duration, top, why string) {
	t.Helper()
	got, gotTop, err := Estimate(ops)
	if err != nil {
		t.Fatalf("Không muốn lỗi, nhận: %v", err)
	}
	if got != total || gotTop != top {
		t.Errorf("Muốn (%v, %q) vì %s. Nhận (%v, %q)", total, top, why, got, gotTop)
	}
}

func TestEstimate(t *testing.T) {
	t.Run("số lần nhiều chưa chắc là tốn nhất", func(t *testing.T) {
		want(t, []Op{{"ram", 2000, false}, {"dc", 2, false}}, 1200*time.Microsecond, "dc", "RAM 0,2 ms còn hai vòng mạng 1 ms")
	})
	t.Run("các dòng cùng loại phải cộng lại", func(t *testing.T) {
		want(t, []Op{{"dc", 12, false}, {"disk", 1, false}, {"dc", 12, false}}, 22*time.Millisecond, "dc", "hai dòng dc cộng 12 ms, lớn hơn một disk 10 ms")
	})
	t.Run("gửi song song chỉ tốn một lần", func(t *testing.T) {
		want(t, []Op{{"dc", 1, false}, {"dc", 40, true}}, time.Millisecond, "dc", "1 vòng rồi 40 vòng cùng lúc là 2 vòng")
	})
	t.Run("song song mà không có lần nào thì không tốn", func(t *testing.T) {
		want(t, []Op{{"wan", 0, true}}, 0, "", "Count = 0")
	})
	t.Run("bằng nhau thì lấy tên đứng trước", func(t *testing.T) {
		for range 20 {
			want(t, []Op{{"ssd", 5, false}, {"dc", 1, false}}, time.Millisecond, "dc", "cả hai 500 µs")
		}
	})
	t.Run("loại lạ thì báo lỗi", func(t *testing.T) {
		if _, _, err := Estimate([]Op{{"gpu", 1, false}}); err == nil {
			t.Error("Loại \"gpu\" không có trong bảng: muốn lỗi, nhận nil. Đừng coi nó là 0")
		}
	})
}
