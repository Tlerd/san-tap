package exercise

import "testing"

func TestServers(t *testing.T) {
	cases := []struct {
		name      string
		peak, one Load
		pct       int
		spare     int
		want      int
	}{
		{"chừa dư và làm tròn lên", Load{90000, 100}, Load{40000, 10000}, 60, 0, 4},
		{"chia hết thì không thêm máy", Load{48000, 100}, Load{40000, 10000}, 60, 0, 2},
		{"tin mỗi giây mới là nút thắt", Load{1000, 9000}, Load{40000, 2000}, 50, 0, 9},
		{"hai giới hạn không cộng dồn", Load{100000, 5000}, Load{50000, 2000}, 100, 0, 3},
		{"cộng máy dự phòng sau cùng", Load{200000, 100}, Load{50000, 10000}, 70, 1, 7},
		{"tải nhỏ vẫn cần một máy", Load{5, 1}, Load{40000, 10000}, 60, 1, 2},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := Servers(c.peak, c.one, c.pct, c.spare); got != c.want {
				t.Errorf("Đỉnh %+v, một máy %+v, dùng %d%%, dự phòng %d: muốn %d máy, nhận %d", c.peak, c.one, c.pct, c.spare, c.want, got)
			}
		})
	}
}
