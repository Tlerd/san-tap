package exercise

import (
	"slices"
	"testing"
)

func TestSplit(t *testing.T) {
	t.Run("chia hết vẫn đúng", func(t *testing.T) {
		if got := Split(90, 3); !slices.Equal(got, []int{30, 30, 30}) {
			t.Errorf("Split(90, 3) = %v, muốn [30 30 30]", got)
		}
	})
	t.Run("phần dư không bị mất", func(t *testing.T) {
		if got := Split(100, 3); !slices.Equal(got, []int{34, 33, 33}) {
			t.Errorf("Split(100, 3) = %v, muốn [34 33 33]", got)
		}
	})
	t.Run("phần dư lớn được rải đều chứ không dồn", func(t *testing.T) {
		if got := Split(11, 4); !slices.Equal(got, []int{3, 3, 3, 2}) {
			t.Errorf("Split(11, 4) = %v, muốn [3 3 3 2]. Dồn dư cho một người là che triệu chứng", got)
		}
	})
	t.Run("tổng và độ chênh đúng với mọi số nhỏ", func(t *testing.T) {
		for total := 0; total <= 60; total++ {
			for n := 1; n <= 9; n++ {
				got := Split(total, n)
				sum := 0
				for _, v := range got {
					sum += v
				}
				if len(got) != n || sum != total || slices.Max(got)-slices.Min(got) > 1 {
					t.Fatalf("Split(%d, %d) = %v", total, n, got)
				}
			}
		}
	})
	t.Run("đầu vào không hợp lệ trả nil", func(t *testing.T) {
		for _, c := range [][2]int{{10, 0}, {10, -2}, {-1, 3}} {
			func() {
				defer func() {
					if r := recover(); r != nil {
						t.Errorf("Split(%d, %d) panic: %v", c[0], c[1], r)
					}
				}()
				if got := Split(c[0], c[1]); got != nil {
					t.Errorf("Split(%d, %d) = %v, muốn nil", c[0], c[1], got)
				}
			}()
		}
	})
}
