package exercise

import (
	"testing"
	"time"
)

var day = []int{300, 360, 360, 360, 420, 600}

func TestSearch(t *testing.T) {
	t.Run("vị trí đầu tiên khi có phần tử trùng", func(t *testing.T) {
		for x, want := range map[int]int{0: 0, 300: 0, 301: 1, 360: 1, 361: 4, 600: 5, 601: 6} {
			if got := LowerBound(day, x); got != want {
				t.Errorf("LowerBound(%v, %d): muốn %d, nhận %d. Gặp bằng thì vẫn tìm tiếp bên trái", day, x, want, got)
			}
		}
		if got := LowerBound(nil, 5); got != 0 {
			t.Errorf("danh sách rỗng: muốn 0, nhận %d", got)
		}
	})
	t.Run("khoảng gồm đầu trái, không gồm đầu phải", func(t *testing.T) {
		cases := [][3]int{{360, 420, 3}, {300, 301, 1}, {0, 2000, 6}, {420, 420, 0}, {600, 300, 0}, {700, 800, 0}}
		for _, c := range cases {
			if got := CountBetween(day, c[0], c[1]); got != c[2] {
				t.Errorf("CountBetween(%d, %d): muốn %d, nhận %d", c[0], c[1], c[2], got)
			}
		}
	})
	t.Run("200 nghìn câu hỏi trên 200 nghìn lượt xong kịp", func(t *testing.T) {
		const n = 200_000
		a := make([]int, n)
		for i := range a {
			a[i] = i
		}
		done := make(chan int, 1)
		go func() {
			sum := 0
			for i := range n {
				sum += CountBetween(a, i, i+10)
			}
			done <- sum
		}()
		select {
		case got := <-done:
			if want := 10*n - 45; got != want {
				t.Errorf("tổng sai: muốn %d, nhận %d", want, got)
			}
		case <-time.After(time.Second):
			t.Fatal("Quá 1 giây: đang dò từng phần tử. Mỗi bước phải bỏ được một nửa")
		}
	})
}
