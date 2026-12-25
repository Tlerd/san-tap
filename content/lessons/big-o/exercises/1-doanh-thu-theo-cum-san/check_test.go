package exercise

import (
	"maps"
	"testing"
	"time"
)

func TestRevenue(t *testing.T) {
	courts := []Court{{1, 10}, {2, 10}, {3, 20}, {4, 30}}
	t.Run("cộng theo cụm sân", func(t *testing.T) {
		got := Revenue(courts, []Booking{{1, 100}, {2, 50}, {3, 70}, {1, 1}})
		if want := (map[int]int{10: 151, 20: 70}); !maps.Equal(got, want) {
			t.Errorf("muốn %v, nhận %v. Cụm không có lượt thì không có khóa", want, got)
		}
	})
	t.Run("sân lạ bị bỏ qua", func(t *testing.T) {
		got := Revenue(courts, []Booking{{99, 500}, {3, 70}})
		if want := (map[int]int{20: 70}); !maps.Equal(got, want) {
			t.Errorf("muốn %v, nhận %v. Đừng cộng vào cụm 0 khi không tìm thấy sân", want, got)
		}
	})
	t.Run("không có lượt đặt", func(t *testing.T) {
		if got := Revenue(courts, nil); len(got) != 0 {
			t.Errorf("muốn rỗng, nhận %v", got)
		}
	})
	t.Run("100 nghìn sân và 200 nghìn lượt xong kịp", func(t *testing.T) {
		const n = 100_000
		cs := make([]Court, n)
		for i := range cs {
			cs[i] = Court{i, i % 100}
		}
		bs := make([]Booking, 2*n)
		for i := range bs {
			bs[i] = Booking{n - 1 - i%n, 1}
		}
		done := make(chan map[int]int, 1)
		go func() { done <- Revenue(cs, bs) }()
		select {
		case got := <-done:
			if len(got) != 100 || got[0] != 2000 {
				t.Errorf("kết quả sai: %d cụm, cụm 0 = %d, muốn 100 cụm và 2000", len(got), got[0])
			}
		case <-time.After(time.Second):
			t.Fatal("Quá 1 giây: mỗi lượt đang dò cả danh sách sân. Lập map một lần rồi tra")
		}
	})
}
