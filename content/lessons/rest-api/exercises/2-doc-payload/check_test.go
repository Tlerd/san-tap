package exercise

import (
	"errors"
	"slices"
	"strings"
	"testing"
)

func decode(s string) (Booking, error) { return DecodeBooking(strings.NewReader(s)) }

func TestDecodeBooking(t *testing.T) {
	t.Run("body đúng được đọc đủ", func(t *testing.T) {
		b, err := decode(`{"courtId":3,"startMin":1140,"endMin":1200}`)
		if err != nil || b != (Booking{3, 1140, 1200}) {
			t.Fatalf("Muốn {3 1140 1200} và không lỗi, nhận %+v, %v", b, err)
		}
	})
	t.Run("startMin bằng 0 là hợp lệ", func(t *testing.T) {
		if _, err := decode(`{"courtId":3,"startMin":0,"endMin":60}`); err != nil {
			t.Fatalf("0 là 00:00, không phải thiếu. Dùng *int để phân biệt. Nhận: %v", err)
		}
	})
	malformed := []struct{ name, body string }{
		{"body rỗng", ``},
		{"JSON cụt", `{"courtId":3`},
		{"sai kiểu", `{"courtId":"ba","startMin":0,"endMin":60}`},
		{"field gõ nhầm", `{"coutrId":3,"startMin":0,"endMin":60}`},
		{"thừa object thứ hai", `{"courtId":3,"startMin":0,"endMin":60}{"courtId":4}`},
		{"body quá lớn", `{"courtId":3,"startMin":0,"endMin":60}` + strings.Repeat(" ", 2000)},
	}
	for _, c := range malformed {
		t.Run("400 khi "+c.name, func(t *testing.T) {
			if _, err := decode(c.body); !errors.Is(err, ErrMalformed) {
				t.Errorf("Muốn ErrMalformed, nhận %v", err)
			}
		})
	}
	invalid := []struct {
		name, body string
		want       []FieldError
	}{
		{"thiếu cả ba field", `{}`, []FieldError{{"courtId", "required"}, {"endMin", "required"}, {"startMin", "required"}}},
		{"nhiều field sai cùng lúc", `{"courtId":0,"startMin":1145,"endMin":2000}`, []FieldError{{"courtId", "invalid"}, {"endMin", "invalid"}, {"startMin", "invalid"}}},
		{"giờ kết thúc trước giờ bắt đầu", `{"courtId":3,"startMin":1200,"endMin":1140}`, []FieldError{{"endMin", "before_start"}}},
		{"giờ kết thúc bằng giờ bắt đầu", `{"courtId":3,"startMin":1200,"endMin":1200}`, []FieldError{{"endMin", "before_start"}}},
	}
	for _, c := range invalid {
		t.Run("422 khi "+c.name, func(t *testing.T) {
			_, err := decode(c.body)
			var v *ValidationError
			if !errors.As(err, &v) {
				t.Fatalf("Muốn *ValidationError, nhận %v", err)
			}
			got := slices.Clone(v.Fields)
			slices.SortFunc(got, func(a, b FieldError) int { return strings.Compare(a.Field, b.Field) })
			if !slices.Equal(got, c.want) {
				t.Errorf("Muốn đủ các lỗi %v, nhận %v", c.want, got)
			}
		})
	}
}
