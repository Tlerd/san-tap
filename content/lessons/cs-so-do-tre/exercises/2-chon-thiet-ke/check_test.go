package exercise

import (
	"testing"
	"time"
)

const ms = time.Millisecond

func loop() Design {
	d := Design{Name: "lần lượt", Calls: []Call{{nil, ms}}}
	for i := range 10 {
		d.Calls = append(d.Calls, Call{[]int{i}, ms})
	}
	return d
}

func fan() Design {
	d := Design{Name: "song song", Calls: []Call{{nil, ms}}}
	for range 10 {
		d.Calls = append(d.Calls, Call{[]int{0}, ms})
	}
	return d
}

var join = Design{Name: "gộp", Calls: []Call{{nil, 8 * ms}}}

func TestDesign(t *testing.T) {
	latency := func(d Design, rtt, want time.Duration, why string) {
		t.Helper()
		if got := Latency(d, rtt); got != want {
			t.Errorf("Thiết kế %q, rtt %v: muốn %v vì %s, nhận %v", d.Name, rtt, want, why, got)
		}
	}
	t.Run("nối tiếp thì cộng mọi vòng", func(t *testing.T) {
		latency(loop(), ms, 22*ms, "11 lời gọi x (1 + 1) ms")
	})
	t.Run("song song chỉ tính đường dài nhất", func(t *testing.T) {
		latency(fan(), ms, 4*ms, "2 đợt x 2 ms, không phải 11 lời gọi")
	})
	t.Run("lời gọi chậm nhất không đứng cuối vẫn quyết định", func(t *testing.T) {
		d := Design{Name: "lệch", Calls: []Call{{nil, 50 * ms}, {nil, ms}, {[]int{1}, ms}}}
		latency(d, ms, 51*ms, "lời gọi đầu xong sau cùng")
	})
	t.Run("chờ cái chậm nhất trong số phải chờ", func(t *testing.T) {
		d := Design{Name: "hợp lại", Calls: []Call{{nil, 9 * ms}, {nil, 2 * ms}, {[]int{1, 0}, ms}}}
		latency(d, ms, 12*ms, "bắt đầu lúc 10 ms, cộng 2 ms")
	})
	all := []Design{loop(), join, fan()}
	t.Run("mạng nhanh thì song song thắng câu gộp nặng", func(t *testing.T) {
		if got := Pick(all, ms); got != "song song" {
			t.Errorf("rtt 1ms: song song 4ms, gộp 9ms. Muốn \"song song\", nhận %q. Ít lời gọi chưa chắc nhanh hơn", got)
		}
	})
	t.Run("mạng xa thì câu gộp thắng", func(t *testing.T) {
		if got := Pick(all, 150*ms); got != "gộp" {
			t.Errorf("rtt 150ms: gộp 158ms, song song 302ms. Muốn \"gộp\", nhận %q", got)
		}
	})
	t.Run("bằng thời gian thì chọn ít lời gọi hơn", func(t *testing.T) {
		one := Design{Name: "một", Calls: []Call{{nil, ms}}}
		two := Design{Name: "hai", Calls: []Call{{nil, ms}, {nil, ms}}}
		if got := Pick([]Design{two, one}, ms); got != "một" {
			t.Errorf("Cả hai mất 2ms. Muốn thiết kế ít lời gọi \"một\", nhận %q", got)
		}
	})
}
