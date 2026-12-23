package exercise

import "testing"

type overlapFn func(as, ae, bs, be int) bool

func right(as, ae, bs, be int) bool { return as < be && bs < ae }

// caught báo có case nào cho thấy bản f sai không.
func caught(f overlapFn) bool {
	for _, c := range Cases() {
		if f(c.AStart, c.AEnd, c.BStart, c.BEnd) != c.Want && right(c.AStart, c.AEnd, c.BStart, c.BEnd) == c.Want {
			return true
		}
	}
	return false
}

func TestCases(t *testing.T) {
	t.Run("mọi case đều đúng luật", func(t *testing.T) {
		if len(Cases()) == 0 {
			t.Fatal("Bảng đang trống")
		}
		for _, c := range Cases() {
			if c.AStart >= c.AEnd || c.BStart >= c.BEnd {
				t.Errorf("Case %q có khung giờ không hợp lệ: Start phải nhỏ hơn End", c.Name)
			} else if got := right(c.AStart, c.AEnd, c.BStart, c.BEnd); got != c.Want {
				t.Errorf("Case %q: bạn ghi Want=%v, nhưng theo luật là %v", c.Name, c.Want, got)
			}
		}
	})
	mutants := []struct {
		name, tip string
		f         overlapFn
	}{
		{"bản luôn nói có giao", "Cần case hai khung không giao", func(as, ae, bs, be int) bool { return true }},
		{"bản chỉ nhận trùng khít", "Cần case giao một phần", func(as, ae, bs, be int) bool { return as == bs && ae == be }},
		{"bản tính đứng cạnh phía trước là giao", "Cần case B kết thúc đúng lúc A bắt đầu", func(as, ae, bs, be int) bool { return as <= be && bs < ae }},
		{"bản tính đứng cạnh phía sau là giao", "Cần case B bắt đầu đúng lúc A kết thúc", func(as, ae, bs, be int) bool { return as < be && bs <= ae }},
		{"bản chỉ xét giờ bắt đầu của B", "Cần case B bắt đầu trước A mà vẫn giao", func(as, ae, bs, be int) bool { return bs >= as && bs < ae }},
		{"bản chỉ xét giờ bắt đầu của A", "Cần case A bắt đầu trước B mà vẫn giao", func(as, ae, bs, be int) bool { return as >= bs && as < be }},
		{"bản quên trường hợp B bao A", "Cần case B trùm kín A", func(as, ae, bs, be int) bool {
			return right(as, ae, bs, be) && !(bs < as && be > ae)
		}},
		{"bản quên trường hợp B nằm trong A", "Cần case B lọt giữa A", func(as, ae, bs, be int) bool {
			return right(as, ae, bs, be) && !(bs > as && be < ae)
		}},
		{"bản quên trường hợp trùng khít", "Cần case hai khung giống hệt", func(as, ae, bs, be int) bool {
			return right(as, ae, bs, be) && !(as == bs && ae == be)
		}},
	}
	for _, m := range mutants {
		t.Run(m.name, func(t *testing.T) {
			if !caught(m.f) {
				t.Errorf("Bản sai này vẫn qua hết bảng của bạn. %s", m.tip)
			}
		})
	}
}
