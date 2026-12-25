package exercise

import (
	"slices"
	"testing"
	"time"
)

const ms = time.Millisecond

func TestMeasure(t *testing.T) {
	t.Run("server khỏe thì hai cách đo giống nhau", func(t *testing.T) {
		a, b := Measure(10*ms, []time.Duration{ms, 2 * ms, ms})
		want := []time.Duration{ms, 2 * ms, ms}
		if !slices.Equal(a, want) || !slices.Equal(b, want) {
			t.Errorf("Muốn cả hai là %v, nhận %v và %v", want, a, b)
		}
	})

	t.Run("một lượt đứng làm các lượt sau trễ lịch", func(t *testing.T) {
		a, b := Measure(10*ms, []time.Duration{ms, 35 * ms, ms, ms, ms, ms, ms})
		wantSend := []time.Duration{ms, 35 * ms, ms, ms, ms, ms, ms}
		wantPlan := []time.Duration{ms, 35 * ms, 26 * ms, 17 * ms, 8 * ms, ms, ms}
		if !slices.Equal(a, wantSend) {
			t.Errorf("fromSend muốn %v, nhận %v", wantSend, a)
		}
		if !slices.Equal(b, wantPlan) {
			t.Errorf("fromPlan muốn %v, nhận %v. Lượt sau phải chờ kết nối rảnh, rồi đo từ lịch", wantPlan, b)
		}
	})

	t.Run("sự cố 1 giây hiện ra ở p99 chỉ khi đo từ lịch", func(t *testing.T) {
		service := slices.Repeat([]time.Duration{ms}, 5000)
		service[100] = 1000 * ms
		a, b := Measure(10*ms, service)
		if got := Percentile(a, 99); got != ms {
			t.Errorf("Đo từ lúc gửi: p99 muốn 1ms, nhận %v", got)
		}
		if got := Percentile(b, 99); got < 500*ms {
			t.Errorf("Đo từ lịch: p99 phải lớn hơn 500ms, nhận %v", got)
		}
	})
}

func TestPercentile(t *testing.T) {
	t.Run("hạng gần nhất và không đổi đầu vào", func(t *testing.T) {
		in := []time.Duration{40 * ms, 10 * ms, 30 * ms, 20 * ms}
		keep := slices.Clone(in)
		if p50, p99 := Percentile(in, 50), Percentile(in, 99); p50 != 20*ms || p99 != 40*ms {
			t.Errorf("Muốn p50=20ms, p99=40ms, nhận %v và %v", p50, p99)
		}
		if !slices.Equal(in, keep) {
			t.Errorf("Percentile đã đổi slice của người gọi: %v. Hãy sắp xếp bản sao", in)
		}
	})

	t.Run("slice rỗng", func(t *testing.T) {
		if got := Percentile(nil, 99); got != 0 {
			t.Errorf("Muốn 0, nhận %v", got)
		}
	})
}
