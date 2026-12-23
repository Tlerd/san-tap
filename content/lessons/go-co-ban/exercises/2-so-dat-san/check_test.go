package exercise

import (
	"errors"
	"slices"
	"strings"
	"testing"
)

func TestLedger(t *testing.T) {
	t.Run("zero value dùng được ngay", func(t *testing.T) {
		var l Ledger
		if err := l.Book(3, 19, "An"); err != nil {
			t.Fatalf("var l Ledger rồi Book(3, 19): muốn nil, nhận %v", err)
		}
		if got := l.Hours(3); !slices.Equal(got, []int{19}) {
			t.Errorf("Hours(3): muốn [19], nhận %v", got)
		}
	})
	t.Run("giờ ngoài 0 tới 23 bị từ chối", func(t *testing.T) {
		var l Ledger
		for _, h := range []int{-1, 24} {
			if err := l.Book(3, h, "An"); !errors.Is(err, ErrHour) {
				t.Errorf("Book giờ %d: muốn errors.Is(err, ErrHour), nhận %v", h, err)
			}
		}
		if err := l.Book(3, 0, "An"); err != nil {
			t.Errorf("Giờ 0 hợp lệ, nhận %v", err)
		}
	})
	t.Run("đặt trùng báo ai đang giữ và không đè tên", func(t *testing.T) {
		var l Ledger
		_ = l.Book(3, 19, "An")
		err := l.Book(3, 19, "Bình")
		if !errors.Is(err, ErrBooked) {
			t.Fatalf("Đặt trùng: muốn errors.Is(err, ErrBooked), nhận %v. Nhớ bọc lỗi bằng %%w", err)
		}
		if !strings.Contains(err.Error(), "An") {
			t.Errorf("Thông báo phải chứa tên người đang giữ giờ (An), nhận %q", err)
		}
		if err := l.Book(3, 19, "Chi"); err == nil || !strings.Contains(err.Error(), "An") {
			t.Errorf("Người giữ giờ vẫn phải là An, nhận %v", err)
		}
	})
	t.Run("cùng giờ ở sân khác được đặt", func(t *testing.T) {
		var l Ledger
		_ = l.Book(3, 19, "An")
		if err := l.Book(5, 19, "Bình"); err != nil {
			t.Errorf("Sân 5 lúc 19h phải đặt được, nhận %v", err)
		}
	})
	t.Run("giờ trả ra tăng dần", func(t *testing.T) {
		var l Ledger
		for _, h := range []int{21, 6, 19, 8, 12, 17} {
			_ = l.Book(1, h, "An")
		}
		if got := l.Hours(1); !slices.Equal(got, []int{6, 8, 12, 17, 19, 21}) {
			t.Errorf("Hours: muốn [6 8 12 17 19 21], nhận %v. Thứ tự duyệt map không cố định", got)
		}
		if got := l.Hours(9); len(got) != 0 {
			t.Errorf("Sân chưa có gì: muốn rỗng, nhận %v", got)
		}
	})
	t.Run("hủy trả đúng true hoặc false và mở lại giờ", func(t *testing.T) {
		var l Ledger
		if l.Cancel(3, 19) {
			t.Error("Hủy trên sổ trống: muốn false")
		}
		_ = l.Book(3, 19, "An")
		if !l.Cancel(3, 19) {
			t.Error("Hủy giờ đang có: muốn true")
		}
		if err := l.Book(3, 19, "Bình"); err != nil {
			t.Errorf("Sau khi hủy phải đặt lại được, nhận %v", err)
		}
	})
}
