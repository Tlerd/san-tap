package exercise

import (
	"errors"
	"strings"
	"testing"
)

func bundle(t *testing.T, discount int64, children ...Node) *Bundle {
	t.Helper()
	b := &Bundle{Discount: discount}
	for _, c := range children {
		if err := b.Add(c); err != nil {
			t.Fatalf("Add hợp lệ nhưng báo lỗi: %v", err)
		}
	}
	return b
}

func tree(t *testing.T) *Bundle {
	match := bundle(t, 10, Item{"sân", 80}, Item{"vợt", 30})
	round := bundle(t, 0, match, Item{"cầu", 20})
	return bundle(t, 20, round, Item{"nước", 50})
}

func TestBundle(t *testing.T) {
	t.Run("giá đúng ở cây ba tầng", func(t *testing.T) {
		if got := tree(t).Price(); got != 150 {
			t.Errorf("Muốn 150 ((80+30-10) + 20 + 50 - 20), nhận %d", got)
		}
	})
	t.Run("giảm quá tổng thì bằng 0", func(t *testing.T) {
		if got := bundle(t, 500, Item{"sân", 80}).Price(); got != 0 {
			t.Errorf("Muốn 0, nhận %d", got)
		}
	})
	t.Run("không cho gói chứa chính nó", func(t *testing.T) {
		a := &Bundle{}
		if err := a.Add(a); !errors.Is(err, ErrCycle) {
			t.Errorf("a.Add(a): muốn ErrCycle, nhận %v", err)
		}
	})
	t.Run("không cho vòng lặp qua nhiều tầng", func(t *testing.T) {
		a, b, c := &Bundle{}, &Bundle{}, &Bundle{}
		bundleErr := errors.Join(a.Add(b), b.Add(c))
		if bundleErr != nil {
			t.Fatalf("Thêm a->b->c là hợp lệ: %v", bundleErr)
		}
		if err := c.Add(a); !errors.Is(err, ErrCycle) {
			t.Fatalf("c.Add(a) tạo vòng a->b->c->a: muốn ErrCycle, nhận %v", err)
		}
		if got := a.Price(); got != 0 {
			t.Errorf("Sau khi từ chối, cây không đổi: muốn 0, nhận %d", got)
		}
	})
	t.Run("cùng một gói con dùng hai lần vẫn hợp lệ", func(t *testing.T) {
		m := bundle(t, 0, Item{"sân", 80})
		if got := bundle(t, 0, m, m).Price(); got != 160 {
			t.Errorf("Muốn 160, nhận %d", got)
		}
	})
	t.Run("duyệt mọi món theo thứ tự", func(t *testing.T) {
		var names []string
		for it := range tree(t).Items() {
			names = append(names, it.Name)
		}
		if got := strings.Join(names, ","); got != "sân,vợt,cầu,nước" {
			t.Errorf("Muốn sân,vợt,cầu,nước, nhận %q", got)
		}
	})
	t.Run("break thì dừng ở mọi tầng", func(t *testing.T) {
		defer func() {
			if r := recover(); r != nil {
				t.Errorf("yield đã trả false nhưng iterator vẫn gọi tiếp: %v", r)
			}
		}()
		n := 0
		for range tree(t).Items() {
			n++
			break
		}
		if n != 1 {
			t.Errorf("Muốn nhận đúng 1 món rồi dừng, nhận %d", n)
		}
	})
}
