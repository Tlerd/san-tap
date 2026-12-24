package exercise

import (
	"errors"
	"go/ast"
	"go/parser"
	"go/token"
	"strings"
	"testing"
)

func TestCheckout(t *testing.T) {
	t.Run("phí giữ chỗ đổi đúng ở mốc 400 nghìn", func(t *testing.T) {
		if got := HoldFee(399_999); got != 10_000 {
			t.Errorf("Đơn 399.999 đ: muốn phí 10.000, nhận %d", got)
		}
		if got := HoldFee(400_000); got != 0 {
			t.Errorf("Đơn đúng 400.000 đ được miễn: muốn 0, nhận %d", got)
		}
	})

	check := func(method string, subtotal, total int64, status string) func(*testing.T) {
		return func(t *testing.T) {
			got, err := Checkout(method, subtotal)
			if err != nil || got != (Receipt{total, status}) {
				t.Errorf("Checkout(%q, %d): muốn {%d %s}, nhận %v (lỗi: %v)", method, subtotal, total, status, got, err)
			}
		}
	}
	t.Run("tiền mặt đơn nhỏ", check("tien-mat", 200_000, 215_000, "CHO_THU"))
	t.Run("tiền mặt đơn lớn vẫn thu phí thu hộ", check("tien-mat", 400_000, 405_000, "CHO_THU"))
	t.Run("chuyển khoản đơn nhỏ", check("chuyen-khoan", 200_000, 210_000, "CHO_XAC_NHAN"))
	t.Run("chuyển khoản đơn lớn được miễn", check("chuyen-khoan", 480_000, 480_000, "CHO_XAC_NHAN"))
	t.Run("ví đơn nhỏ", check("vi", 200_000, 210_000, "DA_TRA"))
	t.Run("ví đơn lớn cũng được miễn", check("vi", 480_000, 480_000, "DA_TRA"))

	t.Run("phương thức lạ ra lỗi", func(t *testing.T) {
		got, err := Checkout("the-cao", 200_000)
		if !errors.Is(err, ErrUnknownMethod) || got != (Receipt{}) {
			t.Errorf("Muốn ErrUnknownMethod và Receipt rỗng, nhận %v (lỗi: %v)", got, err)
		}
	})

	t.Run("số 10000 chỉ viết ở một chỗ", func(t *testing.T) {
		file, err := parser.ParseFile(token.NewFileSet(), "checkout.go", nil, 0)
		if err != nil {
			t.Fatal(err)
		}
		n := 0
		ast.Inspect(file, func(node ast.Node) bool {
			if lit, ok := node.(*ast.BasicLit); ok && strings.ReplaceAll(lit.Value, "_", "") == "10000" {
				n++
			}
			return true
		})
		if n != 1 {
			t.Errorf("Phí giữ chỗ 10_000 đang được viết ở %d chỗ. Muốn đúng 1: đổi luật chỉ sửa một dòng.", n)
		}
	})
}
