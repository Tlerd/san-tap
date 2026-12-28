package exercise

import (
	"slices"
	"testing"
)

var rules = map[string][]string{
	"match":   {"booking"},
	"booking": {"payment"},
}

func expect(t *testing.T, why string, in, want []Import) {
	t.Helper()
	if got := Check(rules, in); !slices.Equal(got, want) {
		t.Errorf("%s: với %v muốn vi phạm %v, nhận %v", why, in, want, got)
	}
}

func TestCheck(t *testing.T) {
	t.Run("phụ thuộc đã khai thì hợp lệ", func(t *testing.T) {
		expect(t, "Đã khai trong deps", []Import{{"match/service", "booking"}, {"booking", "payment"}}, nil)
	})
	t.Run("trong cùng module thì hợp lệ", func(t *testing.T) {
		expect(t, "Cùng module payment", []Import{{"payment/service", "payment/store"}}, nil)
	})
	t.Run("phụ thuộc gián tiếp không được tính", func(t *testing.T) {
		bad := Import{"match/service", "payment"}
		expect(t, "match chưa khai payment, dù booking có khai", []Import{bad}, []Import{bad})
	})
	t.Run("chiều ngược lại là vi phạm", func(t *testing.T) {
		bad := Import{"payment", "booking"}
		expect(t, "payment không khai gì cả", []Import{bad}, []Import{bad})
	})
	t.Run("tên module giống đầu chuỗi vẫn là module khác", func(t *testing.T) {
		a := Import{"match", "booking-report"}
		b := Import{"matchmaker", "booking"}
		expect(t, "So cả tên module, không so tiền tố", []Import{a, b}, []Import{a, b})
	})
	t.Run("giữ đúng thứ tự các vi phạm", func(t *testing.T) {
		a := Import{"payment", "match"}
		ok := Import{"match", "booking"}
		b := Import{"booking/x", "match"}
		expect(t, "Thứ tự đầu vào", []Import{a, ok, b}, []Import{a, b})
	})
}
