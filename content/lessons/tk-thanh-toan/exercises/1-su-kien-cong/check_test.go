package exercise

import (
	"slices"
	"testing"
)

// play áp lần lượt và gom các việc cần làm.
func play(t *testing.T, state string, events ...Event) (Payment, []string) {
	t.Helper()
	p := Payment{State: state, Amount: 200_000}
	var actions []string
	defer func() {
		if r := recover(); r != nil {
			t.Fatalf("panic: %v. Seen có thể là map nil", r)
		}
	}()
	for _, e := range events {
		var a string
		p, a = Apply(p, e)
		if a != "" {
			actions = append(actions, a)
		}
	}
	return p, actions
}

func ev(id, typ string) Event { return Event{ID: id, Type: typ, Amount: 200_000} }

func TestApply(t *testing.T) {
	cases := []struct {
		name, from, want string
		events           []Event
		actions          []string
	}{
		{"đường bình thường", "created", "succeeded", []Event{ev("a", "processing"), ev("b", "succeeded")}, []string{"confirm"}},
		{"gửi trùng chỉ xác nhận một lần", "created", "succeeded", []Event{ev("a", "succeeded"), ev("a", "succeeded"), ev("a", "succeeded")}, []string{"confirm"}},
		{"sự kiện cũ đến muộn bị bỏ qua", "created", "succeeded", []Event{ev("b", "succeeded"), ev("a", "processing"), ev("c", "failed")}, []string{"confirm"}},
		{"hai sự kiện succeeded khác mã vẫn một lần", "created", "succeeded", []Event{ev("a", "succeeded"), ev("b", "succeeded")}, []string{"confirm"}},
		{"thử lại sau thất bại", "processing", "succeeded", []Event{ev("a", "failed"), ev("b", "processing"), ev("c", "succeeded")}, []string{"confirm"}},
		{"tiền về sau khi đã hủy thì hoàn", "canceled", "succeeded", []Event{ev("a", "succeeded")}, []string{"refund"}},
		{"đã hủy thì processing không hồi sinh", "canceled", "canceled", []Event{ev("a", "processing"), ev("b", "failed")}, nil},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			p, got := play(t, c.from, c.events...)
			if p.State != c.want || !slices.Equal(got, c.actions) {
				t.Errorf("Từ %s: muốn trạng thái %s, việc %v. Nhận %s, %v", c.from, c.want, c.actions, p.State, got)
			}
		})
	}

	t.Run("sai số tiền thì đưa người xem", func(t *testing.T) {
		p, got := play(t, "created", Event{ID: "a", Type: "succeeded", Amount: 1_000})
		if p.State != "created" || !slices.Equal(got, []string{"review"}) {
			t.Errorf("Muốn giữ created và việc review, nhận %s, %v", p.State, got)
		}
	})

	t.Run("không sửa map của đầu vào", func(t *testing.T) {
		in := Payment{State: "created", Amount: 200_000, Seen: map[string]bool{"x": true}}
		Apply(in, ev("a", "succeeded"))
		if len(in.Seen) != 1 {
			t.Errorf("Map đầu vào bị ghi thêm: %v. Transaction hủy thì bộ nhớ đã bẩn", in.Seen)
		}
	})
}
