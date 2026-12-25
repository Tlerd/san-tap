package exercise

import (
	"fmt"
	"math/bits"
	"testing"
)

const n = 5000

func filled(p float64) *Bloom {
	f := New(n, p)
	for i := range n {
		f.Add(fmt.Sprintf("ten-%d", i))
	}
	return f
}

func rate(f *Bloom) float64 {
	hits := 0
	for i := range 20000 {
		if f.MayContain(fmt.Sprintf("khach-%d", i)) {
			hits++
		}
	}
	return float64(hits) / 20000
}

func TestBloom(t *testing.T) {
	t.Run("kích thước theo công thức", func(t *testing.T) {
		for _, c := range []struct {
			p    float64
			m, k int
		}{{0.01, 47926, 7}, {0.001, 71888, 10}} {
			if m, k := New(n, c.p).Size(); m != c.m || k != c.k {
				t.Errorf("n=5000 p=%v: muốn m=%d k=%d, nhận m=%d k=%d", c.p, c.m, c.k, m, k)
			}
		}
	})

	t.Run("không bao giờ bỏ sót", func(t *testing.T) {
		f := filled(0.01)
		for i := range n {
			if !f.MayContain(fmt.Sprintf("ten-%d", i)) {
				t.Fatalf("Đã thêm ten-%d mà filter nói chưa có", i)
			}
		}
	})

	t.Run("tỉ lệ sai gần mức cho phép", func(t *testing.T) {
		if r := rate(filled(0.01)); r > 0.015 {
			t.Errorf("Muốn sai khoảng 1%%, đo được %.2f%%", r*100)
		}
		if r := rate(filled(0.001)); r > 0.0025 {
			t.Errorf("Muốn sai khoảng 0,1%%, đo được %.2f%%", r*100)
		}
	})

	t.Run("bit được gói trong uint64 và bật khoảng một nửa", func(t *testing.T) {
		f := filled(0.01)
		m, _ := f.Size()
		if len(f.words) != (m+63)/64 {
			t.Fatalf("Muốn %d phần tử uint64, nhận %d", (m+63)/64, len(f.words))
		}
		on := 0
		for _, w := range f.words {
			on += bits.OnesCount64(w)
		}
		if share := float64(on) / float64(m); share < 0.45 || share > 0.57 {
			t.Errorf("Khi đầy đúng thiết kế, khoảng một nửa số bit bật; nhận %.0f%%", share*100)
		}
	})
}
