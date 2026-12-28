package exercise

import (
	"slices"
	"testing"
)

func want(t *testing.T, got []string, exp ...string) {
	t.Helper()
	if !slices.Equal(got, exp) {
		t.Errorf("Muốn cảnh báo %q, nhận %q", exp, got)
	}
}

func TestLint(t *testing.T) {
	create := Feature{Name: "tao-don"}
	view := Feature{Name: "xem-don", Private: true}
	ok := Criterion{ID: "AC-1", Feature: "tao-don", When: "đơn không có món", Want: "trả 400, không có dòng mới", Denied: true}
	owner := Criterion{ID: "AC-2", Feature: "xem-don", When: "chủ đơn mở đơn", Want: "thấy đủ các món"}
	other := Criterion{ID: "AC-3", Feature: "xem-don", When: "người khác mở đơn", Want: "trả 404", Denied: true}

	t.Run("đề đủ thì không cảnh báo", func(t *testing.T) {
		want(t, Lint([]Feature{create, view}, []Criterion{ok, owner, other}))
	})
	t.Run("tính năng không có tiêu chí", func(t *testing.T) {
		want(t, Lint([]Feature{create, view}, []Criterion{ok}), "thieu:xem-don")
	})
	t.Run("dữ liệu riêng tư mà không có ca từ chối", func(t *testing.T) {
		want(t, Lint([]Feature{view}, []Criterion{owner}), "tu-choi:xem-don")
	})
	t.Run("tiêu chí mơ hồ không được tính là đã phủ", func(t *testing.T) {
		v := Criterion{ID: "AC-9", Feature: "tao-don", When: "tạo đơn", Want: "Hoạt Động Tốt"}
		want(t, Lint([]Feature{create}, []Criterion{v}), "mo-ho:AC-9", "thieu:tao-don")
	})
	t.Run("ca từ chối bỏ trống kết quả vẫn là thiếu", func(t *testing.T) {
		v := Criterion{ID: "AC-4", Feature: "xem-don", When: "người khác mở đơn", Want: "  ", Denied: true}
		want(t, Lint([]Feature{view}, []Criterion{owner, v}), "mo-ho:AC-4", "tu-choi:xem-don")
	})
	t.Run("tiêu chí lạc sang tính năng không có", func(t *testing.T) {
		x := Criterion{ID: "AC-7", Feature: "hoan-tien", When: "hủy đơn", Want: "hoàn đủ tiền"}
		want(t, Lint([]Feature{create}, []Criterion{ok, x}), "la:AC-7")
	})
}
