package exercise

import "testing"

func TestPartitions(t *testing.T) {
	cases := []struct {
		name                  string
		peak, ms, head, want int
	}{
		{"có dự phòng 1,5 lần", 240, 50, 150, 18},
		{"không chia hết thì làm tròn lên", 101, 50, 100, 6},
		{"không có tải vẫn cần một partition", 0, 50, 150, 1},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := Partitions(c.peak, c.ms, c.head); got != c.want {
				t.Errorf("Partitions(%d, %d, %d): muốn %d, nhận %d. Nhân cả dự phòng rồi làm tròn lên.", c.peak, c.ms, c.head, c.want, got)
			}
		})
	}
}

func TestDrain(t *testing.T) {
	even := []int{24000, 24000, 24000, 24000, 24000, 24000}
	cases := []struct {
		name              string
		lag               []int
		consumers, arrive int
		want              int
		ok                bool
	}{
		{"6 consumer cho 6 partition", even, 6, 40, 1800, true},
		{"12 consumer không nhanh hơn 6", even, 12, 40, 1800, true},
		{"3 consumer mỗi người hai partition", even, 3, 40, 7200, true},
		{"hàng tồn dồn vào một partition", []int{60000, 0, 0, 0, 0, 0}, 6, 0, 3000, true},
		{"tin đến bằng năng lực thì không xả được", even, 6, 120, 0, false},
		{"không có hàng tồn và đủ sức", []int{0, 0}, 2, 10, 0, true},
		{"không có consumer", even, 0, 0, 0, false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, ok := DrainSeconds(c.lag, c.consumers, 50, c.arrive)
			if ok != c.ok || (ok && got != c.want) {
				t.Errorf("lag %v, %d consumer, đến %d/s: muốn (%d, %v), nhận (%d, %v). Mỗi partition chỉ có một consumer; hãy tính người chậm nhất.", c.lag, c.consumers, c.arrive, c.want, c.ok, got, ok)
			}
		})
	}
}
