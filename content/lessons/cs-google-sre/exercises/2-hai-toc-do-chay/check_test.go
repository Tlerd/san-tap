package exercise

import "testing"

// run tạo n phút, mỗi phút 1000 request và bad lượt hỏng. 1 lượt hỏng là burn rate 1.
func run(n, bad int) []Minute {
	out := make([]Minute, n)
	for i := range out {
		out[i] = Minute{1000, bad}
	}
	return out
}

func join(parts ...[]Minute) []Minute {
	var out []Minute
	for _, p := range parts {
		out = append(out, p...)
	}
	return out
}

func TestDecide(t *testing.T) {
	cases := []struct {
		name    string
		history []Minute
		want    string
	}{
		{"mọi thứ bình thường thì im", run(4320, 0), ""},
		{"sự cố nặng kéo dài một giờ thì gọi người", join(run(4260, 0), run(60, 20)), "page"},
		{"đợt chớp nhoáng 2 phút không gọi người", join(run(4318, 0), run(2, 100)), ""},
		{"đã sửa xong 10 phút thì không gọi nữa", join(run(4250, 0), run(60, 20), run(10, 0)), ""},
		{"lỗi 1% đều đặn 6 giờ: luật 6 giờ gọi người", join(run(3960, 0), run(360, 10)), "page"},
		{"rỉ nhẹ 3 ngày thì mở ticket", run(4320, 2), "ticket"},
		{"rỉ đã hết 7 giờ trước thì không mở ticket", join(run(3900, 3), run(420, 0)), ""},
		{"lịch sử ngắn mà lỗi nặng vẫn gọi người", run(10, 50), "page"},
		{"không có request thì im", []Minute{{0, 0}}, ""},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := Decide(c.history, 0.999); got != c.want {
				t.Errorf("Muốn %q, nhận %q", c.want, got)
			}
		})
	}
}
