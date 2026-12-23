package exercise

import "testing"

func TestSimulate(t *testing.T) {
	check := func(t *testing.T, addrs []int, lineSize, capacity, wantHits, wantMisses int, note string) {
		t.Helper()
		h, m := Simulate(addrs, lineSize, capacity)
		if h != wantHits || m != wantMisses {
			t.Errorf("Muốn %d trúng và %d trượt, nhận %d trúng và %d trượt. %s", wantHits, wantMisses, h, m, note)
		}
	}
	// lưới 16x16 số int64, lưu từng hàng liền nhau
	grid := func(byColumn bool) []int {
		var out []int
		for i := range 16 {
			for j := range 16 {
				r, c := i, j
				if byColumn {
					r, c = j, i
				}
				out = append(out, (r*16+c)*8)
			}
		}
		return out
	}
	t.Run("đọc tuần tự 16 số chỉ trượt 2 lần", func(t *testing.T) {
		var a []int
		for i := range 16 {
			a = append(a, i*8)
		}
		check(t, a, 64, 2, 14, 2, "Nhớ theo line (địa chỉ chia lineSize), không theo địa chỉ.")
	})
	t.Run("nhảy đúng một line mỗi lần thì trượt hết", func(t *testing.T) {
		check(t, []int{0, 64, 128, 192, 256, 320, 384, 448}, 64, 2, 0, 8, "Mỗi địa chỉ nằm ở một line khác.")
	})
	t.Run("bỏ line lâu chưa dùng chứ không bỏ line vào trước", func(t *testing.T) {
		check(t, []int{0, 64, 0, 128, 0}, 64, 2, 2, 3, "Lần trúng phải đưa line về vị trí mới dùng (LRU, không phải FIFO).")
	})
	t.Run("đi theo hàng tận dụng cache", func(t *testing.T) {
		check(t, grid(false), 64, 4, 224, 32, "256 số nằm trên 32 line.")
	})
	t.Run("đi theo cột trượt liên tục", func(t *testing.T) {
		check(t, grid(true), 64, 4, 0, 256, "Cache phải giới hạn đúng capacity line.")
	})
	t.Run("cache chứa 0 line thì không bao giờ trúng", func(t *testing.T) {
		check(t, []int{0, 0, 0}, 64, 0, 0, 3, "capacity bằng 0.")
	})
}
