package exercise

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"strings"
	"testing"
)

var week = []Booking{
	{Court: "Sân 1", Hours: 1, HourPrice: 200000, Status: "CONFIRMED"},
	{Court: "Sân 2", Hours: 2, HourPrice: 150000, Status: "CONFIRMED"},
	{Court: "Sân 3", Hours: 1, HourPrice: 200000, Status: "CANCELLED"},
}

func short(v int64) string { return fmt.Sprintf("%dk", v/1000) }

func TestReport(t *testing.T) {
	t.Run("Price trả số đồng", func(t *testing.T) {
		if got := Price(week[1]); got != 300000 {
			t.Errorf("2 giờ giá 150000: muốn 300000 đồng, nhận %d", got)
		}
	})

	t.Run("doanh thu chỉ cộng lượt CONFIRMED", func(t *testing.T) {
		if got := Revenue(week); got != 500000 {
			t.Errorf("Muốn 500000 (lượt CANCELLED không tính), nhận %d", got)
		}
	})

	t.Run("đổi cách hiển thị thì con số vẫn đúng", func(t *testing.T) {
		if got := Report(week, short); got != "Doanh thu: 500k" {
			t.Errorf("Với format kiểu 500k: muốn %q, nhận %q. Report phải dùng format được truyền vào", "Doanh thu: 500k", got)
		}
	})

	t.Run("format chỉ được gọi một lần với tổng", func(t *testing.T) {
		var seen []int64
		Report(week, func(v int64) string { seen = append(seen, v); return "x" })
		if len(seen) != 1 || seen[0] != 500000 {
			t.Errorf("Cộng bằng số trước, định dạng sau cùng. Muốn format nhận đúng [500000], nhận %v", seen)
		}
	})

	t.Run("dòng hóa đơn dùng cùng seam", func(t *testing.T) {
		if got := InvoiceLine(week[0], short); got != "Sân 1: 200k" {
			t.Errorf("Muốn %q, nhận %q", "Sân 1: 200k", got)
		}
	})

	t.Run("Revenue không đọc chuỗi dành cho người", func(t *testing.T) {
		f, err := parser.ParseFile(token.NewFileSet(), "report.go", nil, 0)
		if err != nil {
			t.Fatalf("Không đọc được report.go: %v", err)
		}
		for _, d := range f.Decls {
			fn, ok := d.(*ast.FuncDecl)
			if !ok || fn.Name.Name != "Revenue" {
				continue
			}
			ast.Inspect(fn, func(n ast.Node) bool {
				id, ok := n.(*ast.Ident)
				if !ok {
					return true
				}
				if id.Name == "strconv" || id.Name == "strings" || id.Name == "PriceText" || strings.HasPrefix(id.Name, "Sscan") {
					t.Errorf("Revenue còn dùng %s. Tính tiền từ Price, đừng đọc ngược chuỗi của màn hình", id.Name)
				}
				return true
			})
		}
	})
}
