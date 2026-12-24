package exercise

import (
	"errors"
	"fmt"
	"sync"
	"sync/atomic"
	"testing"
)

func redeem(s *Site, prefix string, tries int) (ok int) {
	for i := range tries {
		if s.Redeem(fmt.Sprint(prefix, i)) == nil {
			ok++
		}
	}
	return ok
}

func TestCoupon(t *testing.T) {
	t.Run("mất mạng vẫn không vượt trần", func(t *testing.T) {
		a, b := NewSite("a", 10, 6), NewSite("b", 10, 4)
		x, y := redeem(a, "a", 20), redeem(b, "b", 20)
		if x != 6 || y != 4 {
			t.Errorf("Muốn a nhận đúng 6, b đúng 4 lượt. Nhận %d và %d. So phần đã dùng của chính nơi này với quota, không so tổng với trần", x, y)
		}
		if err := a.Redeem("thêm"); !errors.Is(err, ErrSoldOut) {
			t.Errorf("Hết quota: muốn ErrSoldOut, nhận %v", err)
		}
	})

	t.Run("trộn lặp lại không đếm đúp", func(t *testing.T) {
		a, b := NewSite("a", 10, 5), NewSite("b", 10, 5)
		redeem(a, "a", 3)
		redeem(b, "b", 2)
		for range 3 {
			a.Merge(b.Counts())
			b.Merge(a.Counts())
		}
		if a.Total() != 5 || b.Total() != 5 {
			t.Errorf("Đã dùng 3 + 2: muốn hai nơi cùng 5, nhận %d và %d. Trộn là max từng ô", a.Total(), b.Total())
		}
		c := a.Counts()
		c["a"] = 99
		if a.Total() != 5 {
			t.Errorf("Counts phải trả bản sao")
		}
	})

	t.Run("cùng đơn gọi lại không tốn thêm lượt", func(t *testing.T) {
		a := NewSite("a", 2, 1)
		if err1, err2 := a.Redeem("đơn 1"), a.Redeem("đơn 1"); err1 != nil || err2 != nil || a.Total() != 1 {
			t.Errorf("Muốn hai lần đều nil và tổng 1. Nhận %v, %v, tổng %d", err1, err2, a.Total())
		}
	})

	t.Run("chuyển quota trừ bên cho và cộng bên nhận một lần", func(t *testing.T) {
		a, b, c := NewSite("a", 10, 8), NewSite("b", 10, 2), NewSite("c", 10, 0)
		redeem(a, "a", 3)
		if _, err := a.Give("b", 6); !errors.Is(err, ErrSoldOut) {
			t.Errorf("a chỉ còn 5 lượt chưa dùng: chuyển 6 phải ErrSoldOut, nhận %v", err)
		}
		g, err := a.Give("b", 4)
		if err != nil {
			t.Fatalf("Chuyển 4 phải được, nhận %v", err)
		}
		b.Receive(g)
		b.Receive(g)
		c.Receive(g)
		x, y, z := redeem(a, "a2", 20), redeem(b, "b", 20), redeem(c, "c", 5)
		if x != 1 || y != 6 || z != 0 {
			t.Errorf("Sau khi chuyển: muốn a thêm 1, b 6, c 0. Nhận %d, %d, %d. Grant lặp lại hay sai địa chỉ không được cộng", x, y, z)
		}
	})

	t.Run("hai grant khác nhau đều được nhận", func(t *testing.T) {
		a, b := NewSite("a", 4, 4), NewSite("b", 4, 0)
		g1, _ := a.Give("b", 1)
		g2, _ := a.Give("b", 1)
		b.Receive(g1)
		b.Receive(g2)
		if got := redeem(b, "b", 5); got != 2 {
			t.Errorf("Hai grant, mỗi cái 1 lượt: muốn b nhận 2, nhận %d. Mỗi grant cần Seq riêng", got)
		}
	})

	t.Run("nhiều request cùng lúc", func(t *testing.T) {
		a := NewSite("a", 50, 50)
		var ok atomic.Int32
		var wg sync.WaitGroup
		for i := range 300 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				if a.Redeem(fmt.Sprint(i)) == nil {
					ok.Add(1)
				}
			}()
		}
		wg.Wait()
		if ok.Load() != 50 || a.Total() != 50 {
			t.Errorf("Quota 50, 300 request: muốn đúng 50, nhận %d (tổng %d). Kiểm tra và tăng trong cùng một lần khóa", ok.Load(), a.Total())
		}
	})
}
