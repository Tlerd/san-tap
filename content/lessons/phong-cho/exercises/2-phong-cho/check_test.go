package exercise

import (
	"fmt"
	"slices"
	"testing"
	"time"
)

var t0 = time.Unix(1_800_000_000, 0)

func at(s float64) time.Time { return t0.Add(time.Duration(s * float64(time.Second))) }

func fill(r *Room, n int) {
	for i := range n {
		r.Join(fmt.Sprintf("u%d", i))
	}
}

func TestRoom(t *testing.T) {
	t.Run("tải lại trang giữ nguyên chỗ", func(t *testing.T) {
		r := New(1, 10, time.Minute, t0)
		a, b, again := r.Join("an"), r.Join("binh"), r.Join("an")
		if a != 1 || b != 2 || again != 1 {
			t.Fatalf("Muốn vị trí 1, 2, rồi An vẫn 1. Nhận %d, %d, %d", a, b, again)
		}
	})

	t.Run("cho vào theo tốc độ, vào trước ra trước", func(t *testing.T) {
		r := New(2, 100, time.Minute, t0)
		fill(r, 10)
		got := r.Admit(at(1))
		if !slices.Equal(got, []string{"u0", "u1"}) {
			t.Fatalf("Sau 1 giây với 2 người/giây muốn [u0 u1], nhận %v", got)
		}
		if got := r.Admit(at(1.5)); !slices.Equal(got, []string{"u2"}) {
			t.Fatalf("Nửa giây sau thêm 1 lượt, muốn [u2], nhận %v", got)
		}
	})

	t.Run("rảnh lâu không dồn thành một đợt lớn", func(t *testing.T) {
		r := New(3, 100, time.Minute, t0)
		fill(r, 50)
		if got := r.Admit(at(600)); len(got) != 3 {
			t.Fatalf("Tích được tối đa 1 giây là 3 lượt, nhận %d người", len(got))
		}
	})

	t.Run("số phiên mở không vượt giới hạn", func(t *testing.T) {
		r := New(10, 2, time.Minute, t0)
		fill(r, 6)
		if got := r.Admit(at(1)); len(got) != 2 {
			t.Fatalf("Chỉ có 2 chỗ, nhận %d người. Tốc độ thôi chưa đủ", len(got))
		}
		if got := r.Admit(at(2)); len(got) != 0 {
			t.Fatalf("Chưa ai trả chỗ mà vẫn cho vào %v", got)
		}
		if p := r.Join("u0"); p != 0 {
			t.Fatalf("Người đang có phiên phải nhận 0, nhận %d", p)
		}
		r.Release("u0")
		if got := r.Admit(at(3)); !slices.Equal(got, []string{"u2"}) {
			t.Fatalf("u0 trả chỗ thì u2 được vào ngay, nhận %v", got)
		}
	})

	t.Run("phiên bỏ dở tự hết hạn", func(t *testing.T) {
		r := New(10, 1, 30*time.Second, t0)
		fill(r, 3)
		r.Admit(at(1))
		if got := r.Admit(at(20)); len(got) != 0 {
			t.Fatalf("Phiên mới được 19 giây, chưa hết hạn, nhận %v", got)
		}
		if got := r.Admit(at(31)); !slices.Equal(got, []string{"u1"}) {
			t.Fatalf("Quá 30 giây thì u1 phải được vào, nhận %v", got)
		}
	})

	t.Run("hết chỗ thì ngừng cho vào", func(t *testing.T) {
		r := New(10, 10, time.Minute, t0)
		fill(r, 5)
		r.SoldOut()
		if got := r.Admit(at(5)); len(got) != 0 {
			t.Fatalf("Đã bán hết, không được cho vào %v", got)
		}
	})
}
